const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const zlib = require('zlib');

const QUESTIONS = JSON.parse(fs.readFileSync(path.join(__dirname, 'questions.json'), 'utf8'));
let TOD = { truths: [], dares: [] };
try { TOD = JSON.parse(fs.readFileSync(path.join(__dirname, 'truthordare.json'), 'utf8')); }
catch (e) { TOD = (QUESTIONS.tod || { truths: [], dares: [] }); }
const TOD18 = QUESTIONS.tod18 || { truths: [], dares: [] };
function ageFromDob(dob) {
  const d = new Date(String(dob || '') + 'T00:00:00');
  if (!d || isNaN(d.getTime())) return null;
  const now = new Date();
  let a = now.getFullYear() - d.getFullYear();
  const m = now.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) a--;
  if (a < 0 || a > 120) return null;
  return a;
}
// Never Have I Ever: the room plays its category deck, and an 18+ room adds the spicy cards on top
function nhieDeckFor(room) {
  const list = ['cat:' + (room.category || 'popular')];
  if (room.mature) list.push('spicy');
  return list;
}
function nhieRebuild(room) {
  room.decks = nhieDeckFor(room);
  room.deck = buildDeck(room.decks);
  (room.custom || []).forEach(function (c) { room.deck.push({ text: c.text, tier: 'yours', by: c.by }); });
  room.index = 0;
  room.stats = {};
  room.players.forEach(function (x) { x.answer = null; });
}
function everyone18(room) {
  return room.players.length > 0 && room.players.every(function (p) { return p.age18 === true; });
}
// the deploy stamp covers the page, the script and the stylesheet: a deploy that changes
// either asset gives every phone a new URL for it, so the service worker cannot serve a
// stale script under an unchanged key
const BUILD = crypto.createHash('sha256')
  .update(fs.readFileSync(path.join(__dirname, 'index.html')))
  .update(fs.readFileSync(path.join(__dirname, 'app.js')))
  .update(fs.readFileSync(path.join(__dirname, 'app.css')))
  .update(fs.readFileSync(path.join(__dirname, 'server.js')))
  .digest('hex').slice(0, 12);
// the test deployment: the same app, plus a badge that can release the build on screen
// to the live site. Only the test service has TEST_MODE=1, so live never shows it.
const TEST_MODE = process.env.TEST_MODE === '1';
const GH_REPO = process.env.GH_REPO || 'cheikhjox887/fingers-online';
const LIVE_DEPLOY_HOOK = process.env.LIVE_DEPLOY_HOOK || '';
const LIVE_URL = (process.env.LIVE_URL || 'https://fingroon.onrender.com').replace(/\/+$/, '');
const SELF_COMMIT = process.env.RENDER_GIT_COMMIT || '';
// the design service builds the design branch, so its button has to move main first:
// the live service only ever deploys main. Only the design service sets RELEASE_FROM=design.
const RELEASE_FROM = process.env.RELEASE_FROM || 'test';
const GH_TOKEN = process.env.GH_TOKEN || '';
const DESIGN_BRANCH = process.env.DESIGN_BRANCH || 'design';
let releaseBusy = false;
const GAME_KEYS = ['nhie', 'tod', 'xo', 'hang', 'odd', 'cc', 'ludo', 'sl', 'c4', 'prop', 'bb', 'escape', 'ihj', 'watch'];
// watch is a room of its own, not a game, so it never counts in the games number
const GAME_COUNT = GAME_KEYS.filter(function (k) { return k !== 'watch'; }).length;
const DECKS = ['warmup', 'party', 'spicy', 'deep'];
const CATEGORIES = {
  popular: { label: 'Popular', decks: ['party', 'spicy'] },
  normal: { label: 'Normal', decks: ['warmup', 'party'] },
  party: { label: 'Party', decks: ['party', 'spicy', 'deep'] },
  couple: { label: 'For Couple', decks: ['deep', 'spicy'] },
  teens: { label: 'Teens', decks: ['warmup', 'party'] }
};
function categoryOf(key) { return CATEGORIES[key] || CATEGORIES.popular; }

// ---- escape chapters ---------------------------------------------------
// Each chapter is its own place, its own story and its own puzzles. Two
// players, two halves of the same place: every answer exists only in the
// conversation between them, and the answers never leave this file.
const CHAPTERS = {
  lighthouse: {
    id: 'lighthouse',
    num: 'I',
    title: 'The Lighthouse',
    place: 'Last Watch',
    eyebrow: 'Chapter I \u00b7 The lighthouse',
    tagline: 'Ten past four in the lamp room, and a boat that will not wait.',
    blurb: 'A lamp room above a cold sea. The keeper\u2019s wall and the visitor\u2019s wall, and one light between you.',
    seconds: 15 * 60,
    palette: { sky: '#061a26', deep: '#0b3140', glow: '#ffd166', mist: 'rgba(120,190,220,.16)' },
    intro: 'Ten past four, and the lamp room is cold enough to see your breath. The door shut behind you and the handle came away in your hand. Below, the sea is doing what it always does. At dawn the supply boat comes past the point, and it only comes if the light is turning. Two of you, two sides of the same room, and neither of you can see the other\u2019s wall.',
    roles: { keeper: 'Keeper\u2019s side', visitor: 'Visitor\u2019s side' },
    finale: {
      type: 'sequence',
      title: 'The lamp',
      note: 'Four switches around the lamp, two on each side of the room. Set your two in the order of the glasses, and your partner does the same on their side.',
      seq: { keeper: ['amber', 'green'], visitor: ['blue', 'red'] },
      labels: { amber: 'Amber', green: 'Green', blue: 'Blue', red: 'Red' },
      colors: { amber: '#f59e0b', green: '#22c55e', blue: '#3b82f6', red: '#ef4444' }
    },
    win: 'The lamp is lit, and the boat sees it.',
    lose: 'The boat passed in the dark.',
    stations: [
      {
        id: 'chest',
        title: 'The sea chest',
        prompt: 'A three-digit padlock on the chest under the hooks.',
        keeper: 'Three hooks above the chest, each with a brass tag: WICK 4, OIL 7, LENS 2.',
        visitor: 'Stencilled on the chest lid: PACKED IN ORDER, OIL then WICK then LENS. The padlock takes the tag numbers in that order.',
        answer: '742',
        hint: 'The lid gives the order, the hooks give the numbers: oil, then wick, then lens.',
        hintAr: 'الغطا بيعطي الترتيب، والخطافات بتعطي الأرقام: زيت، بعدين فتيل، بعدين عدسة.',
        slot: '3 digits',
        found: 'The chest opens. Inside: a fuse, wrapped in oilcloth.'
      },
      {
        id: 'radio',
        title: 'The ship radio',
        prompt: 'Four dials for a call sign.',
        keeper: 'Four dials on the radio. The paint is worn off two of them: dial 2 reads I, dial 3 reads D.',
        visitor: 'A card taped under the chart: "The word is what the moon does to the sea, twice a day. Dials 2 and 3 hold its middle letters."',
        answer: 'المد',
        alt: ['TIDE'],
        hint: 'The moon pulls the sea twice a day. Dials 2 and 3 already hold the middle of the word.',
        hintAr: 'القمر بيشد البحر مرتين بالنهار. الدواليب ٢ و٣ عندهم نص الكلمة.',
        slot: '4 letters',
        found: 'The radio crackles. The power switch for the lamp is live.'
      },
      {
        id: 'chart',
        title: 'The chart table',
        prompt: 'Four spare lamp glasses on the shelf, and a rhyme pinned over the chart.',
        keeper: 'Four lamp glasses on the shelf, numbered: 1 red, 2 green, 3 blue, 4 amber.',
        visitor: 'A rhyme in the keeper\u2019s hand, pinned over the chart: "Set the glasses as the day goes: first the sun, then the grass, then the sea, then the warning light."',
        answer: '4231',
        hint: 'Sun is amber, grass is green, sea is blue, warning light is red. Read their numbers in that order.',
        hintAr: 'الشمس عنبر، العشب أخضر، البحر أزرق، ضو التحذير أحمر. اقرا أرقامهن بهالترتيب.',
        slot: '4 digits',
        found: 'Glass order: amber, green, blue, red.'
      }
    ]
  },
  train: {
    id: 'train',
    num: 'II',
    title: 'The Night Train',
    place: 'Carriage Nine',
    eyebrow: 'Chapter II \u00b7 The night train',
    tagline: 'The 01:40 sleeper, stopped between stations in the fog.',
    blurb: 'A sleeper carriage that has stopped moving. Two ends of the same corridor, and a guard who is not coming.',
    seconds: 15 * 60,
    palette: { sky: '#0a0d1c', deep: '#1b2140', glow: '#a5b4fc', mist: 'rgba(140,150,200,.14)' },
    intro: 'The 01:40 sleeper stopped twenty minutes ago and has not moved since. Fog is pressed flat against the glass. The corridor lamp has gone out, and the door at the end of carriage nine is locked from the outside. Somewhere ahead the dining car is dark, and the guard\u2019s rounds are not coming. Two of you, at two ends of the same carriage.',
    roles: { keeper: 'The rear end', visitor: 'The forward end' },
    finale: {
      type: 'together',
      title: 'The emergency valve',
      note: 'There is one valve at each end of the carriage. The pressure only holds if both of you pull at the same moment. Count it out loud, then pull together.',
      labels: { keeper: 'Pull the rear valve', visitor: 'Pull the forward valve' },
      window: 2500
    },
    win: 'The brakes let go, and the carriage rolls free of the fog.',
    lose: 'The fog closes over the carriage for good.',
    stations: [
      {
        id: 'plates',
        title: 'The brass plates',
        prompt: 'Three plates riveted above the door, and a lock beneath them.',
        keeper: 'Three brass plates above the door, stamped: LAMP 6, COAL 3, WATER 9.',
        visitor: 'Chalked under the plates: "When the whistle goes the order is WATER, then LAMP, then COAL." The lock takes the numbers in that order.',
        answer: '963',
        hint: 'The whistle order decides the order; the plates are stamped in a different one.',
        hintAr: 'ترتيب الصفارة هو الترتيب؛ الأرقام محفورة عالصفايح بترتيب تاني.',
        slot: '3 digits',
        found: 'The lock drops. A guard\u2019s key on a string, still warm.'
      },
      {
        id: 'menu',
        title: 'The dining car menu',
        prompt: 'A menu card from the dining car, and a safe under the fold-down table.',
        keeper: 'The menu card: SOUP 2/6, PIE 1/9, CHEESE 4/1, PORT 7/3.',
        visitor: 'On the back, in pencil: "The safe takes the second number of the soup, the first of the pie, the second of the cheese, the first of the port."',
        answer: '6117',
        hint: 'Second digit of the soup, first of the pie, second of the cheese, first of the port.',
        hintAr: 'تاني رقم من الشوربا، أول رقم من الفطيرة، تاني رقم من الجبنة، أول رقم من البورت.',
        slot: '4 digits',
        found: 'The safe opens. A folded timetable, one line circled in red.'
      },
      {
        id: 'morse',
        title: 'The corridor lamp',
        prompt: 'The lamp over the corridor door is blinking, slow and deliberate.',
        keeper: 'The corridor lamp blinks three groups: dot dot dash dot, then dash dash dash, then dash dash dot.',
        visitor: 'A morse card in the seat pocket: F is dot dot dash dot, O is dash dash dash, G is dash dash dot. The lock takes the three letters.',
        answer: 'FOG',
        hint: 'One group per letter, and the card gives you all three of them: F, O, G.',
        hintAr: 'كل مجموعة حرف، والبطاقة بتعطيك التلاتة: F، O، G.',
        slot: '3 letters',
        found: 'The lamp steadies. The corridor door is unlocked from this side.'
      }
    ]
  },
  attic: {
    id: 'attic',
    num: 'III',
    title: 'The Clockmaker\u2019s Attic',
    place: 'Twelve Past Midnight',
    eyebrow: 'Chapter III \u00b7 The clockmaker\u2019s attic',
    tagline: 'Every clock in the room stopped at twelve past midnight. One of them is still ticking.',
    blurb: 'A workshop shut since the night its owner died. Gears, dust, and a door behind the clock face.',
    seconds: 16 * 60,
    palette: { sky: '#120c1e', deep: '#2a1c3a', glow: '#e9d5ff', mist: 'rgba(190,160,230,.14)' },
    intro: 'The workshop has been shut since the night the clockmaker died, and the dust on the bench says so. Every clock in the room is stopped at twelve past midnight, except one, and that one is ticking. The only door out is behind the great clock face, and the face has no handle. Two of you, two halves of a workshop, and a man\u2019s last work still running.',
    roles: { keeper: 'The bench side', visitor: 'The wall side' },
    finale: {
      type: 'code',
      title: 'The clock face',
      note: 'The door behind the clock face takes four digits, and neither of you was given all of them. Say your half out loud, then both of you enter the whole code.',
      answer: '4712',
      halves: { keeper: '4 7', visitor: '1 2' }
    },
    win: 'The clock face swings open on the stair.',
    lose: 'The ticking stops, and the workshop goes quiet for good.',
    stations: [
      {
        id: 'springs',
        title: 'The drawer of springs',
        prompt: 'A shallow drawer of labelled springs, and a brass safe behind it.',
        keeper: 'A drawer of labelled springs: QUARTER 15, HALF 30, THREE-QUARTER 45, FULL 60. The safe beside it has a dial for minutes, one for hours, one for seconds.',
        visitor: 'A note pinned inside the drawer: "Minutes in a quarter. Hours in a full turn of the clock. Seconds in half a minute. In that order."',
        answer: '151230',
        hint: 'Minutes in a quarter, hours in a full turn, seconds in half a minute.',
        hintAr: 'دقايق ربع الساعة، ساعات الدورة الكاملة، ثواني نص الدقيقة.',
        slot: '6 digits',
        found: 'The safe clicks. Inside: a brass key, too small for any door here.'
      },
      {
        id: 'gears',
        title: 'The gear train',
        prompt: 'Four gears on the bench, each stamped with a tooth count and a letter.',
        keeper: 'Four gears on the bench, stamped: 8 with R, 12 with I, 24 with N, 40 with G.',
        visitor: 'Chalk on the bench: "Smallest to largest, the letters spell the lock."',
        answer: 'RING',
        hint: 'Smallest gear first: 8, 12, 24, 40. Read the letters in that order.',
        hintAr: 'أصغر ترس أول: ٨، ١٢، ٢٤، ٤٠. اقرا الحروف بهالترتيب.',
        slot: '4 letters',
        found: 'The gear train turns. Something heavy shifts behind the wall.'
      },
      {
        id: 'chime',
        title: 'The chime barrel',
        prompt: 'The chime barrel is pinned for a tune that never got played.',
        keeper: 'The chime barrel is pinned in four places: 3, 7, 1, 9.',
        visitor: 'A note under the barrel: "Play the pins backwards, then the last two digits of the hour the clock stopped." The lock takes six digits.',
        answer: '917312',
        hint: 'Pins backwards first, then the two digits of the hour every clock stopped at.',
        hintAr: 'المسامير بالعكس أول، بعدين رقمين الساعة يلي وقفت عليها كل الساعات.',
        slot: '6 digits',
        found: 'The barrel turns. The clock face is lit from behind.'
      }
    ]
  }
};
const CHAPTER_ORDER = ['lighthouse', 'train', 'attic'];
function chapterOf(key) { return CHAPTERS[String(key || '').toLowerCase()] || CHAPTERS.lighthouse; }

function escInit(chapter) {
  return {
    chapter: chapterOf(chapter).id,
    startedAt: 0, solved: [], wrong: 0,
    pressed: { keeper: [], visitor: [] },
    ready: { keeper: false, visitor: false },
    begin: { keeper: false, visitor: false },
    valve: { keeper: 0, visitor: 0 },
    code: { keeper: false, visitor: false },
    wonAt: 0, lostAt: 0
  };
}
function escRoom(room) { if (!room.esc) room.esc = escInit(); if (!room.esc.chapter) room.esc.chapter = 'lighthouse'; return room.esc; }
function escRole(room, pid) {
  const at = room.players.map(function (p) { return p.id; }).indexOf(pid);
  if (at < 0) return null;
  return at === 0 ? 'keeper' : 'visitor';
}
function escRoleLabel(ch, role) { return (ch.roles && ch.roles[role]) || (role === 'keeper' ? 'Keeper\u2019s side' : 'Visitor\u2019s side'); }
function escDeadline(room) {
  const e = escRoom(room);
  return e.startedAt ? e.startedAt + chapterOf(e.chapter).seconds * 1000 : 0;
}
function escWin(room) {
  const e = escRoom(room);
  if (e.wonAt) return;
  e.wonAt = Date.now();
  if (room.escTimer) { clearTimeout(room.escTimer); room.escTimer = null; }
}
function escState(room, pid) {
  const e = escRoom(room);
  const ch = chapterOf(e.chapter);
  const role = escRole(room, pid) || 'keeper';
  const other = role === 'keeper' ? 'visitor' : 'keeper';
  const endsAt = escDeadline(room);
  if (!e.wonAt && !e.lostAt && endsAt && Date.now() >= endsAt) e.lostAt = endsAt;
  const stop = e.wonAt || e.lostAt || Date.now();
  // a chapter with no started clock has no spare time to report: the screen shows the win
  // without a figure instead of claiming the full 15 minutes were left
  const msLeft = !endsAt ? 0 : Math.max(0, endsAt - stop);
  const f = ch.finale;
  let fin;
  if (f.type === 'sequence') {
    fin = {
      type: 'sequence', title: f.title, note: f.note,
      mine: (f.seq[role] || []).slice(),
      pressed: e.pressed[role].slice(),
      ready: !!e.ready[role],
      partnerPressed: e.pressed[other].length,
      partnerTotal: (f.seq[other] || []).length,
      partnerReady: !!e.ready[other],
      labels: f.labels, colors: f.colors
    };
  } else if (f.type === 'together') {
    fin = {
      type: 'together', title: f.title, note: f.note,
      mineLabel: f.labels[role], window: f.window,
      pulled: !!e.valve[role], partnerPulled: !!e.valve[other]
    };
  } else {
    fin = {
      type: 'code', title: f.title, note: f.note,
      half: f.halves[role], len: String(f.answer).length,
      myDone: !!e.code[role], partnerDone: !!e.code[other]
    };
  }
  fin.open = e.solved.length >= ch.stations.length;
  fin.partnerLabel = escRoleLabel(ch, other);
  return {
    chapter: {
      id: ch.id, num: ch.num, title: ch.title, place: ch.place, eyebrow: ch.eyebrow,
      tagline: ch.tagline, blurb: ch.blurb, palette: ch.palette
    },
    role: role,
    roleLabel: escRoleLabel(ch, role),
    awaiting: !e.startedAt && !e.wonAt && !e.lostAt,
    myBegin: !!(e.begin && e.begin[role]),
    partnerBegin: !!(e.begin && e.begin[other]),
    intro: ch.intro,
    msLeft: msLeft,
    totalMs: ch.seconds * 1000,
    solved: e.solved.slice(),
    total: ch.stations.length,
    wrong: e.wrong || 0,
    stations: ch.stations.map(function (s) {
      const done = e.solved.indexOf(s.id) > -1;
      return { id: s.id, title: s.title, prompt: s.prompt, clue: s[role], slot: s.slot, solved: done, found: done ? s.found : '' };
    }),
    finale: fin,
    winLine: ch.win,
    loseLine: ch.lose,
    won: !!e.wonAt,
    lost: !!e.lostAt,
    clockRan: !!e.startedAt,
    timeUsed: e.wonAt && e.startedAt ? Math.round((e.wonAt - e.startedAt) / 1000) : 0
  };
}
function escScheduleEnd(room) {
  if (room.escTimer) { clearTimeout(room.escTimer); room.escTimer = null; }
  const e = escRoom(room);
  if (!e.startedAt || e.wonAt || e.lostAt) return;
  const left = escDeadline(room) - Date.now();
  if (left <= 0) { e.lostAt = escDeadline(room); return; }
  room.escTimer = setTimeout(function () {
    room.escTimer = null;
    if (!room.esc.wonAt && !room.esc.lostAt) { room.esc.lostAt = Date.now(); broadcast(room); }
  }, Math.min(left, 2147483000));
}

// ---- odd one out: the imposter word game -------------------------------
// Everyone in the room gets the same secret word, except one player who gets
// no word at all and has to bluff. The words and the copy are ours.
const ODD_WORDS = {
  'Kitchen': ['whisk','colander','ladle','toaster','kettle','grater','spatula','blender','sieve','rolling pin','thermometer','apron'],
  'Places': ['harbour','market','stadium','library','rooftop','basement','platform','lighthouse','cemetery','airport','bakery','bridge'],
  'Animals': ['otter','heron','badger','gecko','falcon','beetle','dolphin','raccoon','pelican','hedgehog','cobra','moth'],
  'Jobs': ['plumber','barber','referee','florist','tailor','lifeguard','butcher','archivist','surveyor','welder','usher','cartographer'],
  'Objects': ['lantern','padlock','umbrella','compass','typewriter','hourglass','magnet','mirror','telescope','whistle','trolley','battery'],
  'Travel': ['ferry','hostel','runway','suitcase','passport','timetable','layover','platform ticket','hitchhiker','cable car','boarding pass','shuttle'],
  'Party': ['confetti','karaoke','punch bowl','playlist','toast','pinata','dance floor','balloon','ice bucket','photobooth','speech','leftovers'],
  'Weather': ['drizzle','hail','fog','thunder','frost','heatwave','rainbow','gust','sleet','sunburn','puddle','breeze'],
  'Screen': ['subtitle','soundtrack','sequel','trailer','plot twist','cameo','box office','credits','flashback','cliffhanger','pilot','rerun'],
  'Body': ['knuckle','eyelash','shoulder blade','ankle','elbow','jaw','wrist','palm','temple','shin','heel','spine']
};
// Arabic rooms get Arabic words under the same category keys, so the client's
// category lookup keeps working and an Arabic round never ends on an English answer.
const ODD_WORDS_AR = {
  'Kitchen': ['طنجرة','ملعقة','شوكة','سكينة','كاسة','صحن','غلاية','خلاط','مبشرة','مصفاة','جرن','فتاحة'],
  'Places': ['مرفأ','سوق','ملعب','مكتبة','سطح','قبو','رصيف','منارة','مقبرة','مطار','فرن','جسر'],
  'Animals': ['كلب','قطة','عصفور','حمار','بقر','ديك','جدي','أرنب','فيل','نملة','نحلة','خروف'],
  'Jobs': ['سبّاك','حلاق','حكم','بياع ورد','خياط','منقذ','قصاب','أمين أرشيف','مساح','حدّاد','مرشد','رسّام خرائط'],
  'Objects': ['فانوس','قفل','شمسية','بوصلة','آلة كاتبة','ساعة رملية','مغناطيس','مراية','تلسكوب','صفارة','عربة','بطارية'],
  'Travel': ['معدية','بيت ضيافة','مدرج','شنتة','باسبور','جدول مواعيد','ترانزيت','تذكرة','تلفريك','بطاقة صعود','فان','محطة'],
  'Party': ['كونفيتي','كاريوكي','بالون','كيكة','شمع','هدية','بوق','رقصة','نخب','بلاي ليست','تصفيق','ضحك'],
  'Weather': ['رذاذ','برد','ضباب','رعد','صقيع','موجة حر','قوس قزح','ريح','شتوة','شمس حارقة','بركة','نسيم'],
  'Screen': ['ترجمة','موسيقى','جزء تاني','إعلان','تويست','ظهور خاص','شباك التذاكر','أسماء النهاية','فلاش باك','نهاية معلّقة','حلقة أولى','إعادة'],
  'Body': ['صبع','ركبة','كوع','كتف','كاحل','فك','ظهر','رقبة','كعب','سن','ضلع','رسغ']
};
const ODD_CATS = Object.keys(ODD_WORDS);
function oddPickWord(used, custom, isAr) {
  const mine = (custom || []).filter(function (c) { return c && c.word; });
  if (mine.length && Math.random() < 0.34) {
    const c = mine[Math.floor(Math.random() * mine.length)];
    return { cat: 'Your own words', word: c.word, hint: c.hint || '' };
  }
  const cats = ODD_CATS.filter(function (c) { return used.indexOf(c) === -1; });
  const cat = (cats.length ? cats : ODD_CATS)[Math.floor(Math.random() * (cats.length ? cats.length : ODD_CATS.length))];
  const bank = (isAr && ODD_WORDS_AR[cat]) ? ODD_WORDS_AR : ODD_WORDS;
  const list = bank[cat];
  return { cat: cat, word: list[Math.floor(Math.random() * list.length)] };
}
function oddInit() {
  return { round: 0, phase: 'deal', mode: 'deal', cat: '', word: '', oddId: null, order: [], turnIdx: 0, clues: [], votes: {}, scores: {}, startedAt: 0, revealed: null, usedCats: [], setterId: null, out: {}, gameOver: false, matchWinner: null };
}
function oddRoom(room) { if (!room.odd) room.odd = oddInit(); return room.odd; }
function oddName(room, id) {
  const p = room.players.filter(function (x) { return x.id === id; })[0];
  return p ? p.name : '';
}
function oddDeal(room) {
  const o = oddRoom(room);
  const ids = room.players.map(function (p) { return p.id; }).filter(function (id) { return !(o.out && o.out[id]); });
  if (ids.length < 2) return;
  const pick = oddPickWord(o.usedCats || [], room.oddCustom || [], roomIsAr(room));
  o.usedCats = (o.usedCats || []).concat([pick.cat]).slice(-6);
  o.hint = pick.hint || '';
  o.round = (o.round || 0) + 1;
  o.cat = pick.cat;
  o.word = pick.word;
  o.oddId = (o.oddId && ids.indexOf(o.oddId) > -1) ? o.oddId : ids[Math.floor(Math.random() * ids.length)];
  o.phase = 'clue';
  o.order = ids.slice();
  o.turnIdx = 0;
  o.clues = [];
  o.votes = {};
  o.revealed = null;
  o.startedAt = o.startedAt || Date.now();
  ids.forEach(function (id) { if (typeof o.scores[id] !== 'number') o.scores[id] = 0; });
}
// the room can grow or shrink between rounds: keep the clue order in step with the room
function oddSync(room) {
  const o = oddRoom(room);
  const ids = room.players.map(function (p) { return p.id; }).filter(function (id) { return !(o.out && o.out[id]); });
  if (o.phase === 'deal' || !o.order || !o.order.length) return;
  if (!o.clues || !o.clues.length) {
    // someone joined before the first clue: deal them in, but it is still the same round
    const keepRound = o.round;
    oddDeal(room);
    if (keepRound) o.round = keepRound;
    return;
  }
  o.order = o.order.filter(function (id) { return ids.indexOf(id) > -1; });
  ids.forEach(function (id) { if (o.order.indexOf(id) === -1) o.order.push(id); });
  if (o.turnIdx >= o.order.length) o.turnIdx = 0;
  Object.keys(o.votes || {}).forEach(function (v) { if (ids.indexOf(v) === -1) delete o.votes[v]; });
}
function oddState(room, pid) {
  const o = oddRoom(room);
  const ids = seatedPlayers(room).map(function (p) { return p.id; });
  const me = pid || ids[0];
  const isOdd = o.oddId === me;
  const order = (o.order || []).filter(function (id) { return ids.indexOf(id) > -1; });
  const turnId = order[o.turnIdx] || null;
  const votesFor = {};
  Object.keys(o.votes || {}).forEach(function (v) { votesFor[o.votes[v]] = (votesFor[o.votes[v]] || 0) + 1; });
  const cluesGiven = o.clues.map(function (c) { return c.pid; });
  return {
    round: o.round,
    phase: o.phase,
    cat: o.cat,
    iAmOdd: isOdd,
    word: o.phase === 'reveal' ? o.word : (isOdd ? '' : o.word),
    hint: isOdd ? '' : (o.hint || ''),
    customCount: (room.oddCustom || []).length,
    players: room.players.map(function (p) { return { id: p.id, name: p.name, score: o.scores[p.id] || 0, hasClued: cluesGiven.indexOf(p.id) > -1, votes: votesFor[p.id] || 0, out: !!(o.out && o.out[p.id]) }; }),
    gameOver: !!o.gameOver,
    matchWinner: o.matchWinner || null,
    order: order.map(function (id) { return { id: id, name: oddName(room, id) }; }),
    turnId: o.phase === 'clue' ? turnId : null,
    myTurn: o.phase === 'clue' && turnId === me,
    clues: o.clues.map(function (c) { return { pid: c.pid, name: oddName(room, c.pid), text: c.text }; }),
    myVote: o.votes[me] || null,
    votesIn: Object.keys(o.votes || {}).length,
    reveal: o.revealed,
    scores: o.scores,
    mode: o.mode === 'set' ? 'set' : 'deal',
    needSet: o.mode === 'set' && o.phase === 'set',
    setterName: o.setterId ? oddName(room, o.setterId) : '',
    twoPlayers: ids.length >= 2,
    needMore: ids.length < 2,
    callMode: ids.length === 2,
    canCall: o.phase === 'call' && me !== o.oddId,
    callByName: o.calls ? (oddName(room, Object.keys(o.calls)[0]) || '') : '',
    playerCount: ids.length
  };
}

// ---- colour clash: our own colour and number card game -----------------
// Four colours, numbers, draw two, skip, reverse, wild and wild draw four.
// Hands stay on the server: each phone gets only its own cards.
const CC_COLOURS = ['cedar', 'wave', 'mountain', 'sun'];
const CC_LABEL = { cedar: 'Cedar', wave: 'Wave', mountain: 'Mountain', sun: 'Sun', wild: 'Wasla' };
const CC_SYM = { skip: 'Tannoura', rev: 'U-turn', draw2: 'Jomrok', wild: 'Wasla', wild4: '2at3a' };
let ccSeq = 0;
function ccDeck() {
  const out = [];
  const add = function (c, v) { out.push({ id: 'c' + (++ccSeq), c: c, v: v }); };
  CC_COLOURS.forEach(function (c) {
    add(c, '0');
    for (let n = 1; n <= 9; n++) { add(c, String(n)); add(c, String(n)); }
    ['skip', 'rev', 'draw2'].forEach(function (v) { add(c, v); add(c, v); });
  });
  for (let i = 0; i < 4; i++) { add('wild', 'wild'); add('wild', 'wild4'); }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = out[i]; out[i] = out[j]; out[j] = t; }
  return out;
}
function ccInit() { return { deck: [], discard: [], hands: {}, order: [], turn: 0, dir: 1, colour: '', pending: 0, called: {}, phase: 'play', winner: null, log: [], startedAt: 0, turnMs: Number(process.env.CC_TURN_MS || 30000), turnEnds: 0, turnKey: '' }; }
// Last Card is played to a target: the round that takes someone to it ends the game, and the
// lowest total takes it. Without this the rounds simply went on forever.
const CC_TARGET = Number(process.env.CC_TARGET || 500);
function ccRoom(room) { if (!room.cc) room.cc = ccInit(); return room.cc; }
function ccTop(g) { return g.discard[g.discard.length - 1] || null; }
function ccName(room, id) { const p = room.players.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; }
function ccDraw(g, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    if (!g.deck.length) {
      const top = g.discard.pop();
      g.deck = g.discard.splice(0, Math.max(0, g.discard.length)).map(function (c) { return { id: 'c' + (++ccSeq), c: c.c, v: c.v }; });
      for (let k = g.deck.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); const t = g.deck[k]; g.deck[k] = g.deck[j]; g.deck[j] = t; }
      if (top) g.discard = [top];
      if (!g.deck.length) break;
    }
    out.push(g.deck.pop());
  }
  return out;
}
function ccStart(room) {
  const g = ccInit();
  const ids = room.players.map(function (p) { return p.id; });
  g.order = ids.slice();
  g.deck = ccDeck();
  ids.forEach(function (id) { g.hands[id] = ccDraw(g, 7); });
  // a wild on the opening turn goes back in the deck; any other card plays as itself
  let first = g.deck.pop();
  let guard = 0;
  while (first && (first.v === 'wild' || first.v === 'wild4') && guard++ < 60) {
    g.deck.splice(Math.floor(Math.random() * (g.deck.length + 1)), 0, first);
    first = g.deck.pop();
  }
  g.discard = [first];
  g.colour = first.c;
  // Jawaker: the dealer is chosen at random and the player to their left starts, so the
  // seat that opens the round is random rather than always the host
  g.turn = Math.floor(Math.random() * Math.max(1, g.order.length));
  g.pending = 0; g.pendingKind = null;
  if (first.v === 'skip' || first.v === 'rev' || first.v === 'draw2') {
    // the opener hits the first player: they lose the turn, or pick up two and lose it
    const firstPid = g.order[g.turn];
    if (first.v === 'draw2') g.hands[firstPid] = (g.hands[firstPid] || []).concat(ccDraw(g, 2));
    if (first.v === 'rev') g.dir = -1;
    g.turn = (g.turn + 1) % Math.max(1, g.order.length);
    g.opener = first.v;
  } else g.opener = null;
  g.startedAt = Date.now();
  if (g.scores === undefined) g.scores = {};
  g.log = [{ t: 'start' }];
  room.cc = g;
}
// someone joined after the deal: give them a hand and a place in the order
function ccSeatLate(room) {
  const g = ccRoom(room);
  if (!g.order || !g.order.length) return;
  const ids = room.players.map(function (p) { return p.id; });
  ids.forEach(function (id) {
    if (!g.hands[id]) { g.hands[id] = ccDraw(g, 7); g.order.push(id); }
  });
  const seen = {};
  g.order = g.order.filter(function (id) {
    if (!id || seen[id]) return false;
    seen[id] = 1;
    if (ids.indexOf(id) === -1) return false;
    const p = room.players.filter(function (x) { return x.id === id; })[0];
    if (!p) return false;
    const n = (g.hands[id] || []).length;
    const pts = (g.scores || {})[id] || 0;
    return p.connected || n > 0 || pts > 0;
  });
}
function ccPlayable(card, g, hand) {
  if (!card) return false;
  // with stacking on, a pile has to be answered: a draw two takes a draw two or a wild four,
  // a wild four takes only another wild four
  if (g.stackOn && g.pending > 0) {
    // Jawaker's published Plus rules: a draw two is answered by a draw two, a wild draw four by a wild draw
    // four, and nothing else
    if (g.pendingKind === 'wild4') return card.v === 'wild4';
    return card.v === 'draw2';
  }
  if (card.v === 'wild4') return true;
  if (card.c === 'wild') return true;
  const top = ccTop(g);
  if (card.c === g.colour) return true;
  if (!top) return true;
  return card.v === top.v;
}
function ccState(room, pid) {
  const g = ccRoom(room);
  g.stackOn = !!room.ccStack;
  // the turn timer: a fresh deadline whenever the seat or the pile moves on
  var tkey = String(g.turn) + ':' + (g.discard ? g.discard.length : 0) + ':' + String(g.phase);
  if (tkey !== g.turnKey) { g.turnKey = tkey; g.turnEnds = Date.now() + (g.turnMs || 30000); }
  const ids = room.players.map(function (p) { return p.id; });
  const me = pid || ids[0];
  const turnId = g.order[g.turn] || null;
  const top = ccTop(g);
  // the standings list one row per player still at the table: no ghosts from a phone that
  // reloaded into a new seat, and never the same person twice
  const seenIds = {};
  const live = (g.order || []).filter(function (id) {
    if (!id || seenIds[id]) return false;
    seenIds[id] = 1;
    const p = room.players.filter(function (x) { return x.id === id; })[0];
    if (!p) return false;
    const n = (g.hands[id] || []).length;
    const pts = (g.scores || {})[id] || 0;
    return p.connected || n > 0 || pts > 0;
  });
  return {
    phase: g.phase, winner: g.winner, winnerName: g.winner ? ccName(room, g.winner) : '',
    scores: live.map(function (id) { return { id: id, name: ccName(room, id), pts: (g.scores || {})[id] || 0 }; }),
  turnEnds: g.turnEnds || 0, turnMs: g.turnMs || 30000, now: Date.now(),
    stackOn: !!room.ccStack,
    plus: !!room.ccPlus,
    pending: g.pending || 0,
    lastRound: g.lastRound || null,
    target: g.target || CC_TARGET,
    rounds: g.rounds || 0,
    finalScores: g.finalScores || null,
    colour: g.colour, dir: g.dir,
    top: top ? { c: top.c, v: top.v } : null,
    hand: (g.hands[me] || []).map(function (c) { return { id: c.id, c: c.c, v: c.v, playable: g.phase === 'play' && turnId === me && ccPlayable(c, g, g.hands[me] || []) }; }),
    counts: live.filter(function (id) { return !(room.players || []).some(function (p) { return p.id === id && p.watching; }); }).map(function (id) { const pl0 = room.players.filter(function (p) { return p.id === id; })[0] || {};
      return { id: id, bot: !!pl0.bot, botName: pl0.botName || '', botNameAr: pl0.botNameAr || '', botFace: pl0.botFace || '', seatColour: pl0.seatColour || '', nameColour: pl0.nameColour || '', tableSkin: pl0.tableSkin || '', name: ccName(room, id), n: (g.hands[id] || []).length, called: !!g.called[id] }; }),
    turnId: turnId, turnName: turnId ? ccName(room, turnId) : '', myTurn: turnId === me,
    called: !!g.called[me],
    mustCall: turnId === me && (g.hands[me] || []).length === 2 && !g.called[me],
    deckLeft: g.deck.length,
    twoPlayers: ids.length >= 2
  };
}

// ---- ludo: our own board, our own look ---------------------------------
// 15x15 board, four corners, 52-cell shared loop, five-cell home column each.
const LUDO_COLOURS = ['red', 'amber', 'teal', 'violet'];
const LUDO_START = { red: 0, amber: 13, teal: 26, violet: 39 };
const LUDO_LOOP = (function () {
  const out = [];
  const push = function (x, y) { out.push([x, y]); };
  for (let x = 1; x <= 5; x++) push(x, 6);
  for (let y = 5; y >= 0; y--) push(6, y);
  push(7, 0);
  for (let y = 0; y <= 5; y++) push(8, y);
  for (let x = 9; x <= 14; x++) push(x, 6);
  push(14, 7); push(14, 8);
  for (let x = 13; x >= 9; x--) push(x, 8);
  for (let y = 9; y <= 14; y++) push(8, y);
  push(7, 14);
  for (let y = 14; y >= 9; y--) push(6, y);
  for (let x = 5; x >= 1; x--) push(x, 8);
  push(0, 8); push(0, 7); push(0, 6);
  return out;
})();
const LUDO_HOME = {
  red: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  amber: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  teal: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  violet: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]]
};
// the four yard slots, centred in the 5.4-cell yard box: the yard runs 0.3..5.7, so slots at 1 and 4
// leave the same margin on every side of the 2x2 grid.
const LUDO_YARD = {
  red: [[1, 1], [4, 1], [1, 4], [4, 4]],
  amber: [[10, 1], [13, 1], [10, 4], [13, 4]],
  teal: [[10, 10], [13, 10], [10, 13], [13, 13]],
  violet: [[1, 10], [4, 10], [1, 13], [4, 13]]
};
const LUDO_SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
const LUDO_FINISH = 56;
function ludoInit() { return { seats: [], turn: 0, dice: null, dice2: null, diceLeft: [], phase: 'roll', winner: null, order: [], log: [], sixes: 0, extraRoll: false, startedAt: 0 }; }
// Quick Mode: everyone starts with a token already out and the first one home wins the round
function ludoQuickSetup(room) {
  const g = ludoRoom(room);
  const seats = ludoSeats(room);
  if (!room.ludoQuick) return;
  seats.forEach(function (s) { if (s.tokens[0] < 0) s.tokens[0] = 0; });
}
function ludoRoom(room) { if (!room.ludo) room.ludo = ludoInit(); return room.ludo; }
function ludoSeats(room) {
  const g = ludoRoom(room);
  const ids = room.players.map(function (p) { return p.id; });
  if (g.seats.length === ids.length && g.seats.every(function (s) { return ids.indexOf(s.pid) > -1; })) return g.seats;
  const colours = LUDO_COLOURS.slice(0, Math.max(1, ids.length));
  g.seats = ids.map(function (id, i) { return { pid: id, colour: colours[i] || LUDO_COLOURS[i % 4], tokens: [-1, -1, -1, -1] }; });
  g.turn = 0; g.dice = null; g.diceLeft = []; g.phase = 'roll';
  return g.seats;
}
function ludoTokenPos(seat, r) {
  if (r < 0) return null;
  if (r >= LUDO_FINISH) return { home: true };
  if (r <= 50) { const c = LUDO_LOOP[(LUDO_START[seat.colour] + r) % 52]; return { x: c[0], y: c[1], track: (LUDO_START[seat.colour] + r) % 52 }; }
  const c = LUDO_HOME[seat.colour][r - 51];
  return { x: c[0], y: c[1], track: null };
}
function ludoLegal(g, seat, tokenIdx, dice, six) {
  const r = seat.tokens[tokenIdx];
  if (r >= LUDO_FINISH) return false;
  if (r < 0) return !!six;
  return r + dice <= LUDO_FINISH;
}
// the two dice are two moves, not one: a 6 lifts a token out of home and the other
// die still moves afterwards, which is what a real ludo turn looks like
function ludoDiceLeft(g) {
  if (Array.isArray(g.diceLeft) && g.diceLeft.length) return g.diceLeft;
  if (g.dice) return [g.dice];
  return [];
}
// two of an opponent's tokens on one square is a block: nobody may pass it or land on it
const LUDO_STARTS = Object.keys(LUDO_START).map(function (k) { return LUDO_START[k]; });
function ludoBlocks(seats, seat) {
  const counts = {};
  seats.forEach(function (s) {
    if (s.pid === seat.pid) return;
    s.tokens.forEach(function (r) {
      if (r >= 0 && r <= 50) {
        const c = (LUDO_START[s.colour] + r) % 52;
        // a start square is never a block: everybody has to be able to come out
        if (LUDO_STARTS.indexOf(c) > -1) return;
        counts[c] = (counts[c] || 0) + 1;
      }
    });
  });
  return counts;
}
function ludoBlocked(g, seats, seat, from, to) {
  const counts = ludoBlocks(seats, seat);
  const last = Math.min(to, 50);
  for (let r = from + 1; r <= last; r++) {
    const c = (LUDO_START[seat.colour] + r) % 52;
    if ((counts[c] || 0) >= 2) return true;
  }
  return false;
}
function ludoCanMove(g, seat, i, seats) {
  const r = seat.tokens[i];
  if (r >= LUDO_FINISH) return false;
  const left = ludoDiceLeft(g);
  if (r < 0) return left.indexOf(6) > -1;
  return left.some(function (d) { return r + d <= LUDO_FINISH && !ludoBlocked(g, seats || [], seat, r, r + d); });
}
function ludoAnyMove(g, seat, seats) {
  for (let i = 0; i < 4; i++) if (ludoCanMove(g, seat, i, seats)) return true;
  return false;
}
function ludoHasMove(g, seat, dice, six) {
  for (let i = 0; i < 4; i++) if (ludoLegal(g, seat, i, dice, six)) return true;
  return false;
}
function ludoSix(g) {
  return g.dice === 6;
}
function ludoNext(room) {
  const g = ludoRoom(room);
  g.turn = (g.turn + 1) % g.seats.length;
  g.dice = null;
  g.dice2 = null;
  g.diceLeft = [];
  g.sixes = 0;
  g.extraRoll = false;
  g.phase = 'roll';
}
function ludoState(room, pid) {
  const seats = ludoSeats(room);
  const g = ludoRoom(room);
  const ids = room.players.map(function (p) { return p.id; });
  const me = seats.filter(function (s) { return s.pid === (pid || ids[0]); })[0] || seats[0];
  const turnSeat = seats[g.turn] || null;
  const nameOf = function (id) { const p = room.players.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; };
  const tokens = [];
  seats.forEach(function (s) {
    s.tokens.forEach(function (r, i) {
      const pos = ludoTokenPos(s, r);
      const yard = r < 0 ? LUDO_YARD[s.colour][i] : null;
      tokens.push({
        pid: s.pid, colour: s.colour, i: i, r: r,
        x: yard ? yard[0] : (pos && pos.home ? null : pos.x),
        y: yard ? yard[1] : (pos && pos.home ? null : pos.y),
        home: !!(pos && pos.home), yard: r < 0
      });
    });
  });
  const myTurn = !!turnSeat && turnSeat.pid === (pid || ids[0]);
  const moves = [];
  if (myTurn && g.phase === 'move' && (g.dice || ludoDiceLeft(g).length)) {
    for (let i = 0; i < 4; i++) if (ludoCanMove(g, me, i, seats)) moves.push(i);
  }
  return {
    seats: seats.map(function (s) { const px = room.players.filter(function (x) { return x.id === s.pid; })[0] || {}; return { pid: s.pid, name: nameOf(s.pid), colour: s.colour, bot: !!px.bot, botName: px.botName || '', botNameAr: px.botNameAr || '', botFace: px.botFace || '', seatColour: px.seatColour || '', nameColour: px.nameColour || '', tableSkin: px.tableSkin || '', home: s.tokens.filter(function (r) { return r >= LUDO_FINISH; }).length, tokens: s.tokens.slice() }; }),
    tokens: tokens,
    turnPid: turnSeat ? turnSeat.pid : null,
    turnName: turnSeat ? nameOf(turnSeat.pid) : '',
    turnColour: turnSeat ? turnSeat.colour : '',
    myTurn: myTurn,
    myColour: me ? me.colour : '',
    dice: g.dice,
    dice2: g.dice2 || null,
    diceLeft: ludoDiceLeft(g),
    phase: g.phase,
    moves: moves,
    winner: g.winner,
    winnerName: g.winner ? nameOf(g.winner) : '',
    order: (g.order || []).map(function (id) { return nameOf(id); }),
    quick: !!room.ludoQuick,
    safe: LUDO_SAFE,
    lastCapture: g.lastCapture || null,
    startedAt: g.startedAt
  };
}

// ---- snakes and ladders -------------------------------------------------
const SL_LADDERS = { 2: 38, 7: 14, 8: 31, 15: 26, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 78: 98 };
const SL_SNAKES = { 16: 6, 46: 25, 49: 11, 62: 19, 64: 60, 74: 53, 89: 68, 92: 88, 95: 75, 99: 80 };
// The Jawaker board: obstacles and power-up squares, placed by us and written into the rules.
// Spikes send you back one, a bouncer pushes you one forward, and a trap box drops you
// to the snake head at or below it, so the snake does the falling.
const SL_SPIKES = [19, 44, 73];
const SL_BOUNCERS = [25, 58, 84];
const SL_TRAPS = [33, 61, 92];
const SL_POWER = { 12: 'switch', 27: 'mult', 39: 'advance', 52: 'red', 64: 'blizzard', 77: 'shield', 88: 'reverse' };
const SL_POWER_NAME = {
  switch: 'Switch', mult: 'Multiplier', advance: 'Advancement', red: 'Red Button',
  blizzard: 'Blizzard', shield: 'Shield', reverse: 'Reverse'
};
function slTrapTarget(square) {
  let best = 0;
  Object.keys(SL_SNAKES).forEach(function (k) { const h = Number(k); if (h < square && h > best) best = h; });
  return best ? SL_SNAKES[best] : Math.max(1, square - 10);
}
function slInit() { return { players: [], turn: 0, dice: null, dice2: null, phase: 'roll', winner: null, order: [], log: [], startedAt: 0, power: {}, mult: {}, adv: {}, reverse: {}, blizzard: {}, rolls: {}, orderReady: false }; }
function slRoom(room) { if (!room.sl) room.sl = slInit(); return room.sl; }
function slSeats(room) {
  const g = slRoom(room);
  const ids = room.players.map(function (p) { return p.id; });
  if (g.players.length === ids.length && g.players.every(function (s) { return ids.indexOf(s.pid) > -1; })) return g.players;
  const colours = ['red', 'amber', 'teal', 'violet'];
  g.players = ids.map(function (id, i) { return { pid: id, colour: colours[i % 4], pos: 0 }; });
  g.turn = 0; g.dice = null; g.phase = 'roll';
  return g.players;
}
function slState(room, pid) {
  const g = slRoom(room);
  const seats = slSeats(room);
  const ids = room.players.map(function (p) { return p.id; });
  const nameOf = function (id) { const p = room.players.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; };
  const turnSeat = seats[g.turn] || null;
  return {
    players: seats.map(function (s) { const px = room.players.filter(function (x) { return x.id === s.pid; })[0] || {}; return { pid: s.pid, name: nameOf(s.pid), colour: s.colour, pos: s.pos, bot: !!px.bot, botName: px.botName || '', botNameAr: px.botNameAr || '', botFace: px.botFace || '', seatColour: px.seatColour || '', nameColour: px.nameColour || '', tableSkin: px.tableSkin || '' }; }),
    turnPid: turnSeat ? turnSeat.pid : null,
    turnName: turnSeat ? nameOf(turnSeat.pid) : '',
    turnColour: turnSeat ? turnSeat.colour : '',
    myTurn: !!turnSeat && turnSeat.pid === (pid || ids[0]),
    dice: g.dice,
    dice2: g.dice2 || null,
    phase: g.phase,
    winner: g.winner,
    winnerName: g.winner ? nameOf(g.winner) : '',
    order: (g.order || []).map(function (id) { return nameOf(id); }),
    ladders: SL_LADDERS,
    snakes: SL_SNAKES,
    spikes: SL_SPIKES,
    bouncers: SL_BOUNCERS,
    traps: SL_TRAPS,
    powerAt: SL_POWER,
    powerNames: SL_POWER_NAME,
    held: g.power[(pid || ids[0])] || null,
    heldName: g.power[(pid || ids[0])] ? SL_POWER_NAME[g.power[(pid || ids[0])]] : '',
    canUse: !!(g.power[(pid || ids[0])] && turnSeat && turnSeat.pid === (pid || ids[0]) && g.phase !== 'over'),
    orderRolls: (g.rolls || {}),
    last: g.log[g.log.length - 1] || null
  };
}
// turn order is decided by a roll before the first turn
function slOrderRoll(room) {
  const g = slRoom(room);
  const seats = slSeats(room);
  g.rolls = {};
  seats.forEach(function (s) { g.rolls[s.pid] = 1 + Math.floor(Math.random() * 6); });
  const ranked = seats.slice().sort(function (a, b) { return (g.rolls[b.pid] || 0) - (g.rolls[a.pid] || 0); });
  g.players = ranked;
  g.turn = 0;
  g.orderReady = true;
  g.log.push({ move: 'order', rolls: g.rolls });
  return ranked;
}

// ---- four in a row -----------------------------------------------------
const C4_ROWS = 6, C4_COLS = 7;
function c4Init() { return { board: [], seats: [], turn: 0, phase: 'play', winner: null, line: null, log: [], startedAt: 0 }; }
function c4Room(room) { if (!room.c4) room.c4 = c4Init(); return room.c4; }
function c4Seats(room) {
  const g = c4Room(room);
  const ids = room.players.map(function (p) { return p.id; });
  if (g.seats.length === ids.length && g.seats.every(function (s) { return ids.indexOf(s.pid) > -1; })) return g.seats;
  const colours = ['red', 'amber', 'teal', 'violet'];
  g.seats = ids.slice(0, 2).map(function (id, i) { return { pid: id, colour: colours[i] }; });
  g.board = [];
  for (let r = 0; r < C4_ROWS; r++) { const row = []; for (let c = 0; c < C4_COLS; c++) row.push(null); g.board.push(row); }
  g.turn = 0; g.phase = 'play'; g.winner = null; g.line = null;
  return g.seats;
}
function c4Drop(g, col, who) {
  for (let r = C4_ROWS - 1; r >= 0; r--) if (!g.board[r][col]) { g.board[r][col] = who; return r; }
  return -1;
}
function c4WinAt(g, r, c) {
  const who = g.board[r][c];
  if (!who) return null;
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let d = 0; d < dirs.length; d++) {
    const dr = dirs[d][0], dc = dirs[d][1];
    const line = [[r, c]];
    for (let s = 1; s < 4; s++) { const rr = r + dr * s, cc = c + dc * s; if (rr < 0 || rr >= C4_ROWS || cc < 0 || cc >= C4_COLS || g.board[rr][cc] !== who) break; line.push([rr, cc]); }
    for (let s = 1; s < 4; s++) { const rr = r - dr * s, cc = c - dc * s; if (rr < 0 || rr >= C4_ROWS || cc < 0 || cc >= C4_COLS || g.board[rr][cc] !== who) break; line.unshift([rr, cc]); }
    if (line.length >= 4) return line.slice(0, 4);
  }
  return null;
}
function c4State(room, pid) {
  const g = c4Room(room);
  const seats = c4Seats(room);
  const ids = room.players.map(function (p) { return p.id; });
  const nameOf = function (id) { const p = room.players.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; };
  const turnSeat = seats[g.turn] || null;
  return {
    board: g.board,
    seats: seats.map(function (s) { const px = room.players.filter(function (x) { return x.id === s.pid; })[0] || {}; return { pid: s.pid, name: nameOf(s.pid), colour: s.colour, bot: !!px.bot, botName: px.botName || '', botNameAr: px.botNameAr || '', botFace: px.botFace || '', seatColour: px.seatColour || '', nameColour: px.nameColour || '', tableSkin: px.tableSkin || '' }; }),
    turnPid: turnSeat ? turnSeat.pid : null,
    turnName: turnSeat ? nameOf(turnSeat.pid) : '',
    turnColour: turnSeat ? turnSeat.colour : '',
    myColour: (seats.filter(function (s) { return s.pid === (pid || ids[0]); })[0] || {}).colour || '',
    myTurn: !!turnSeat && turnSeat.pid === (pid || ids[0]),
    phase: g.phase,
    winner: g.winner,
    winnerName: g.winner ? nameOf(g.winner) : '',
    line: g.line,
    draw: g.phase === 'over' && !g.winner,
    last: g.log[g.log.length - 1] || null
  };
}

// ---- beyti: lebanese property board ------------------------------------
const PROP_TILES = [
  { kind: 'corner', name: 'Start', note: 'Collect 200' },
  { kind: 'p', name: 'Hamra', group: 'Beirut', price: 350, rent: 35 },
  { kind: 'p', name: 'Achrafie', sn: 'Achrafie', group: 'Beirut', price: 350, rent: 35 },
  { kind: 'card2', name: 'Hazz', note: 'Draw a Hazz card' },
  { kind: 'p', name: 'Gemmayze', sn: 'Gemmayze', group: 'Beirut', price: 390, rent: 39 },
  { kind: 'tax', name: 'Mazout', amount: 200, note: 'Income tax, 200' },
  { kind: 'p', name: 'Brummana', sn: 'Brummana', group: 'Matn', price: 300, rent: 30 },
  { kind: 'p', name: 'Beit Meri', group: 'Matn', price: 300, rent: 30 },
  { kind: 'card', name: 'Sobhiye', note: 'Draw a Sobhiye card' },
  { kind: 'p', name: 'Baabdat', group: 'Matn', price: 330, rent: 33 },
  { kind: 'corner', name: 'Roumieh', note: 'Just visiting' },
  { kind: 'p', name: 'Jounieh', group: 'Keserwan', price: 260, rent: 26 },
  { kind: 'p', name: 'Kaslik', group: 'Keserwan', price: 260, rent: 26 },
  { kind: 'fee', name: 'Zahmeh', amount: 0, note: 'Traffic. Your next roll is halved.' },
  { kind: 'p', name: 'Faraya', group: 'Keserwan', price: 290, rent: 29 },
  { kind: 'st', name: 'Sarraf', price: 200, note: 'The money changer post' },
  { kind: 'p', name: 'Saida', group: 'South', price: 220, rent: 22 },
  { kind: 'p', name: 'Sour', group: 'South', price: 220, rent: 22 },
  { kind: 'card', name: 'Sobhiye', note: 'Draw a Sobhiye card' },
  { kind: 'p', name: 'Jezzine', group: 'South', price: 240, rent: 24 },
  { kind: 'corner', name: 'Mostashfa', sn: 'Hospital', amount: 40, note: 'The hospital bill, 40' },
  { kind: 'p', name: 'Aley', group: 'Chouf', price: 180, rent: 18 },
  { kind: 'p', name: 'Barouk', group: 'Chouf', price: 180, rent: 18 },
  { kind: 'ut', name: 'Moulida', price: 150, note: 'Electricity' },
  { kind: 'p', name: 'Deir Qamar', group: 'Chouf', price: 200, rent: 20 },
  { kind: 'gen', name: 'Generator shop', sn: 'Gen Shop', note: 'Buy a generator for 60' },
  { kind: 'p', name: 'Chtaura', group: 'Bekaa', price: 140, rent: 14 },
  { kind: 'p', name: 'Zahle', group: 'Bekaa', price: 140, rent: 14 },
  { kind: 'st', name: 'Serwa', price: 200, note: 'Service taxi stand' },
  { kind: 'p', name: 'Baalbek', group: 'Bekaa', price: 150, rent: 15 },
  { kind: 'corner', name: 'Baladiye', amount: 40, note: 'The municipality, 40' },
  { kind: 'p', name: 'Byblos', group: 'North', price: 100, rent: 10 },
  { kind: 'p', name: 'Ehden', group: 'North', price: 100, rent: 10 },
  { kind: 'ut', name: 'Fibre', price: 150, note: 'The fibre line' },
  { kind: 'p', name: 'Tripoli', group: 'North', price: 110, rent: 11 },
  { kind: 'st', name: 'Jomrok', price: 200, note: 'The customs post' },
  { kind: 'p', name: 'Halba', group: 'Akkar', price: 60, rent: 6 },
  { kind: 'p', name: 'Qoubaiyat', sn: 'Qubayat', group: 'Akkar', price: 60, rent: 6 },
  { kind: 'fee', name: 'Wasta', amount: -40, note: 'You know someone: take 40' },
  { kind: 'p', name: 'Hermel', group: 'Akkar', price: 70, rent: 7 }
];
const PROP_ST_RENT = [0, 25, 50, 100, 200], PROP_UT_MULT = [0, 4, 10];
const PROP_HOUSE_MULT = [0, 5, 14, 39, 49, 58], PROP_HOUSE_MAX = 5;
// Sobhiye: the morning coffee visit. Money only, drawn at random, no deck to hold.
const PROP_SOB = [
  { k: 'teta', ar: 'ستي عطتك ظرف.', text: 'Teta slipped you an envelope.', cash: 80, n: 3 },
  { k: 'gen', ar: 'وصلت فاتورة المولّدة.', text: 'The generator bill arrived.', cash: -50, n: 3 },
  { k: 'wedding', ar: 'ابن خالتك عم يتجوّز. بتدفع ٢٠ لكل لاعب.', text: 'Your cousin is getting married. You pay 20 to each player.', each: -20, n: 2 },
  { k: 'nameday', ar: 'عيدك اليوم. كل لاعب بيدفعلك ٢٠.', text: 'It is your name day. Each player pays you 20.', each: 20, n: 2 },
  { k: 'road', ar: 'زحمة على الأوتوستراد. ارجع خانتين وسدّد هناك.', text: 'Traffic on the highway. Go back two squares and settle there.', back: 2, n: 3 },
  { k: 'service', ar: 'مسكتك خدمة. تقدّم ٣ خانات وسدّد هناك.', text: 'You caught a service. Move up three squares and settle there.', fwd: 3, n: 2 },
  { k: 'pipes', ar: 'الشتا فجّر البواري. بتدفع ١٥ عن كل عقار عندك، ٩٠ بالأقصى.', text: 'Winter burst the pipes. You pay 15 per square you own, 90 at most.', perProp: -15, cap: 90, n: 1 },
  { k: 'olives', ar: 'زيتون سنة خير. بتقبض ٢٠ عن كل عقار عندك.', text: 'A good olive harvest. You collect 20 per square you own.', perProp: 20, n: 1 },
  { k: 'bank', ar: 'ما في دولارات بالمصرف وعم ياخدوا منك ٣٠.', text: 'The bank is short of dollars and charges you 30.', cash: -30, n: 3 },
  { k: 'electricite', ar: 'كهرباء زحلة بعتت فاتورة. ادفع ٢٥.', text: 'Electricite de Zahlé sends a bill. Pay 25.', cash: -25, n: 2 }
];
const PROP_WAS = [
  { k: 'cousin', ar: 'ابن عمّك بالمركز. اطلع من رومية ببلاش.', text: 'A cousin at the station. Walk out of Roumieh free.', n: 2 },
  { k: 'baladiye', ar: 'صاحبك بالبلدية. بيلغى رسم واحد.', text: 'A friend at the baladiye. One fee is cancelled.', n: 3 },
  { k: 'family', ar: 'نحنا تقريباً أهل. ادفع نص إيجار واحد.', text: 'We are practically family. Pay half of one rent.', n: 2 },
  { k: 'call', ar: 'تلفون واحد. ارمِ الزهر مرة تانية بعد هالحركة.', text: 'One phone call. Roll again after this move.', n: 3 },
  { k: 'sell', ar: 'الجار بدو يبيع. اشتري الخانة اللي بتوقف عليها بربع السعر ناقص.', text: 'The neighbour wants to sell. Buy the square you land on at a quarter off.', n: 1 },
  { k: 'smile', ar: 'اقبض بضحكة. أول إيجار بتقبضه بيزيد النص.', text: 'Collect with a smile. Your next rent received is half again.', n: 1 },
  { k: 'jomrok', ar: 'واسطة بالجمرك. بيلغى ضريبة واحدة.', text: 'A word at the jomrok. One tax is cancelled.', n: 2 }
];
const PROP_HAZZ = [
  { k: 'lottery', ar: 'ربحت اللوتو. اقبض ١٥٠.', text: 'You won the lottery. Collect 150.', cash: 150, n: 2 },
  { k: 'car', ar: 'السيارة بدها قطعة. ادفع ٦٠.', text: 'The car needs a part. Pay 60.', cash: -60, n: 2 },
  { k: 'wedding2', ar: 'معزوم على عرس. بتدفع ٢٥ لكل لاعب.', text: 'You are invited to a wedding. Pay 25 to each player.', each: -25, n: 2 },
  { k: 'harvest', ar: 'الزيتون جاب منيح. كل لاعب بيدفعلك ١٥.', text: 'The olives did well. Each player pays you 15.', each: 15, n: 2 },
  { k: 'shortcut', ar: 'بتعرف طريق أخصر. تقدّم ٤ خانات.', text: 'You know a shortcut. Move up four squares.', fwd: 4, n: 2 },
  { k: 'traffic', ar: 'الطرقات مسكّرة. ارجع ٣ خانات.', text: 'Roads are blocked. Go back three squares.', back: 3, n: 2 },
  { k: 'solar', ar: 'الطاقة الشمسية سدّدت حالها. اقبض ٢٠ عن كل عقار عندك.', text: 'Solar panels paid for themselves. Collect 20 for each place you own.', perProp: 20, n: 1 },
  { k: 'repair', ar: 'تصليح السطح. ادفع ٢٥ عن كل عقار عندك، ١٠٠ بالأقصى.', text: 'Roof repairs. Pay 25 for each place you own, 100 at most.', perProp: -25, cap: 100, n: 1 },
  { k: 'passport', ar: 'باسبورك جاهز. روح على البداية واقبض ٢٠٠.', text: 'Your passport is ready. Go to Start and collect 200.', start: true, n: 2 },
  { k: 'baladiye2', ar: 'صاحبك بالبلدية. بيلغى رسم واحد.', text: 'A friend at the baladiye. One fee is cancelled.', favour: 'baladiye', n: 2 },
  { k: 'mazout2', ar: 'وصلت فاتورة المازوت. ادفع ٤٥.', text: 'The mazout bill landed. Pay 45.', cash: -45, n: 2 },
  { k: 'teta2', ar: 'ستي اتصلت وبعتت مصاري. اقبض ٩٠.', text: 'Teta called and sent money. Collect 90.', cash: 90, n: 2 }
];
const PROP_CUT_ROUNDS = [5, 9, 13], PROP_GEN_PRICE = 60;
const PROP_START_CASH = 1500, PROP_PASS_GO = 200, PROP_ROUND_LIMIT = 16, PROP_COLOURS = ['red', 'amber', 'teal', 'violet'], PROP_JAIL_TURNS = 3, PROP_JAIL_FEE = 50;
function propInit() { return { seats: [], turn: 0, dice: null, dice2: null, phase: 'roll', pending: null, pendPrice: 0, owner: {}, houses: {}, mort: {}, trade: null, winner: null, round: 0, log: [], startedAt: 0, sob: null, was: null, card: null, door: null, debt: null }; }
function propCut(g) { return PROP_CUT_ROUNDS.indexOf((g.round || 0) + 1) > -1; }
function propCutNext(g) { return PROP_CUT_ROUNDS.indexOf((g.round || 0) + 2) > -1; }
function propRoom(room) { if (!room.prop) room.prop = propInit(); return room.prop; }
function propSeats(room) {
  const g = propRoom(room);
  const ids = room.players.map(function (p) { return p.id; }).slice(0, 4);
  if (g.seats.length === ids.length && g.seats.every(function (s) { return ids.indexOf(s.pid) > -1; })) return g.seats;
  g.seats = ids.map(function (id, i) { return { pid: id, colour: PROP_COLOURS[i], pos: 0, cash: PROP_START_CASH, out: false, jail: 0, held: [], lap: 0, haggleLap: -1 }; });
  g.turn = 0; g.dice = null; g.phase = 'roll'; g.pending = null; g.pendPrice = 0; g.owner = {}; g.winner = null; g.round = 0; g.log = []; g.sob = null; g.was = null; g.card = null; g.door = null; g.gen = {}; g.debt = null;
  return g.seats;
}
function propLog(g, text) { g.log.push({ t: Date.now(), text: text }); if (g.log.length > 40) g.log.shift(); }
function propNameOf(room, pid) { const p = room.players.filter(function (x) { return x.id === pid; })[0]; return p ? p.name : ''; }
function propGroupSize(group) { return PROP_TILES.filter(function (t) { return t.group === group; }).length; }
function propGroupCount(g, group, pid) { return PROP_TILES.filter(function (t) { return t.group === group && g.owner[t.name] === pid; }).length; }
function propSeatOf(g, pid) { return g.seats.filter(function (s) { return s.pid === pid; })[0] || null; }
function propRelease(g, pid) { Object.keys(g.owner).forEach(function (k) { if (g.owner[k] === pid) { delete g.owner[k]; if (g.houses) delete g.houses[k]; } }); }
// a player's score: cash plus the purchase price of everything they own
function propLogIfAny(room, text) {
  try { if (room && room.game === 'prop' && room.prop) { room.prop.log = room.prop.log || []; room.prop.log.push({ text: text }); if (room.prop.log.length > 40) room.prop.log.shift(); } } catch (e) {}
}
function propWorth(g, pid) {
  let n = 0;
  PROP_TILES.forEach(function (t) {
    if (!t.price || g.owner[t.name] !== pid) return;
    n += t.price;
    const h = propHouses(g, t.name);
    if (h) n += propHousePrice(t) * h;
    if (propIsMort(g, t.name)) n -= propMortValue(t);
  });
  const seat = propSeatOf(g, pid);
  return n + (seat ? seat.cash : 0);
}
function propShuffle(a) {
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
  return a;
}
function propDeck(g, which) {
  const src = which === 'sob' ? PROP_SOB : PROP_WAS;
  if (!g[which]) {
    const pile = [];
    src.forEach(function (c) { for (let i = 0; i < c.n; i++) pile.push({ k: c.k, text: c.text, cash: c.cash, each: c.each, perProp: c.perProp, cap: c.cap, back: c.back, fwd: c.fwd }); });
    g[which] = { pile: propShuffle(pile), disc: [] };
  }
  return g[which];
}
function propDrawCard(g, which) {
  const d = propDeck(g, which);
  if (!d.pile.length) { d.pile = propShuffle(d.disc.slice()); d.disc = []; }
  const card = d.pile.pop();
  if (!card) return null;
  d.disc.push(card);
  return card;
}
function propUse(g, seat, k) {
  if (!seat || !seat.held) return false;
  for (let i = 0; i < seat.held.length; i++) { if (seat.held[i].k === k) { seat.held.splice(i, 1); return true; } }
  return false;
}
function propNext(g, room) {
  const alive = g.seats.filter(function (s) { return !s.out; });
  if (alive.length <= 1) {
    g.phase = 'over'; g.winner = alive[0] ? alive[0].pid : null;
    if (alive[0]) propLog(g, propNameOf(room, alive[0].pid) + ' is the last one standing.');
    return;
  }
  let guard = 0;
  do { g.turn = (g.turn + 1) % g.seats.length; if (g.turn === 0) g.round++; guard++; } while (g.seats[g.turn].out && guard < 20);
  if (g.round >= PROP_ROUND_LIMIT) {
    const best = alive.slice().sort(function (a, b) { return propWorth(g, b.pid) - propWorth(g, a.pid); })[0];
    g.phase = 'over'; g.winner = best ? best.pid : null;
    propLog(g, 'Last round. The fullest house takes it.');
    return;
  }
  g.phase = 'roll'; g.pending = null; g.pendPrice = 0;
}
function propOwnedCount(g, kind, pid) {
  return PROP_TILES.filter(function (t) { return t.kind === kind && g.owner[t.name] === pid; }).length;
}
function propHouses(g, name) { return (g.houses && g.houses[name]) || 0; }
function propTileByName(n) { return PROP_TILES.filter(function (t) { return t.name === n; })[0] || null; }
function propGroupTiles(group) { return PROP_TILES.filter(function (t) { return t.kind === 'p' && t.group === group; }); }
function propHousePrice(t) { return Math.round((t.price || 0) / 2); }
function propRent(g, tile, roll) {
  if (tile.kind === 'st') return PROP_ST_RENT[propOwnedCount(g, 'st', g.owner[tile.name])] || 25;
  if (tile.kind === 'ut') return (PROP_UT_MULT[propOwnedCount(g, 'ut', g.owner[tile.name])] || 4) * (roll || 1);
  if (propIsMort(g, tile.name)) return 0;
  const base = tile.rent || Math.round((tile.price || 0) * 0.3);
  const h = propHouses(g, tile.name);
  if (h > 0) return Math.round(base * PROP_HOUSE_MULT[Math.min(h, PROP_HOUSE_MAX)]);
  const own = g.owner[tile.name];
  if (own && propGroupCount(g, tile.group, own) === propGroupSize(tile.group)) return base * 2;
  return base;
}
function propBuildErr(g, pid, name) {
  const t = propTileByName(name);
  if (!t || t.kind !== 'p') return 'Not a place you can build on.';
  if (g.owner[name] !== pid) return 'That one is not yours.';
  const group = propGroupTiles(t.group);
  if (group.some(function (x) { return g.owner[x.name] !== pid; })) return 'You need the whole group first.';
  if (propHouses(g, name) >= PROP_HOUSE_MAX) return 'That one already has a hotel.';
  const low = Math.min.apply(null, group.map(function (x) { return propHouses(g, x.name); }));
  if (propHouses(g, name) > low) return 'Build evenly across the group.';
  const seat = propSeatOf(g, pid);
  if (!seat || seat.cash < propHousePrice(t)) return 'Not enough cash for that house.';
  return '';
}
function propSellErr(g, pid, name) {
  const t = propTileByName(name);
  if (!t || t.kind !== 'p') return 'Nothing to sell there.';
  if (g.owner[name] !== pid) return 'That one is not yours.';
  if (propHouses(g, name) <= 0) return 'No house on that one.';
  const group = propGroupTiles(t.group);
  const high = Math.max.apply(null, group.map(function (x) { return propHouses(g, x.name); }));
  if (propHouses(g, name) < high) return 'Sell the fullest one first.';
  return '';
}
function propTradeClean(g, names, pid) {
  for (let i = 0; i < names.length; i++) {
    const n = names[i];
    const t = propTileByName(n);
    if (!t) return 'Unknown place: ' + n;
    if (g.owner[n] !== pid) return propNameOf({ players: [] }, pid) + ' does not own ' + n;
    if (propHouses(g, n) > 0) return 'Sell the houses on ' + n + ' first.';
  }
  return '';
}
function propTradeOffer(g, room, pid, b) {
  const other = room.players.filter(function (x) { return x.id !== pid; })[0];
  if (!other) return 'There is nobody to trade with yet.';
  const give = (Array.isArray(b.give) ? b.give : []).map(String).slice(0, 8);
  const want = (Array.isArray(b.want) ? b.want : []).map(String).slice(0, 8);
  const cashGive = Math.max(0, Math.min(9999, Math.round(Number(b.cashGive) || 0)));
  const cashWant = Math.max(0, Math.min(9999, Math.round(Number(b.cashWant) || 0)));
  if (!give.length && !want.length && !cashGive && !cashWant) return 'Pick something to trade.';
  let err = propTradeClean(g, give, pid);
  if (err) return err;
  err = propTradeClean(g, want, other.id);
  if (err) return err;
  const me = propSeatOf(g, pid);
  if (me && me.cash < cashGive) return 'Not enough cash for that offer.';
  const them = propSeatOf(g, other.id);
  if (them && them.cash < cashWant) return 'They do not have that much cash.';
  g.trade = { from: pid, fromName: propNameOf(room, pid), to: other.id, toName: other.name || '', give: give, want: want, cashGive: cashGive, cashWant: cashWant, at: Date.now(), n: (g.tradeN = (g.tradeN || 0) + 1) };
  propLog(g, propNameOf(room, pid) + ' offered a trade to ' + (other.name || 'the other player') + '.');
  return '';
}
function propTradeAnswer(g, room, pid, accept) {
  const tr = g.trade;
  if (!tr) return 'No trade on the table.';
  if (tr.to !== pid) return 'That offer is not yours to answer.';
  if (!accept) {
    propLog(g, propNameOf(room, pid) + ' said no to the trade.');
    g.trade = null;
    return '';
  }
  const bad = propTradeClean(g, tr.give, tr.from) || propTradeClean(g, tr.want, tr.to);
  if (bad) { g.trade = null; return bad; }
  const a = propSeatOf(g, tr.from), b = propSeatOf(g, tr.to);
  if (a && a.cash < tr.cashGive) { g.trade = null; return 'They no longer have that cash.'; }
  if (b && b.cash < tr.cashWant) { g.trade = null; return 'You no longer have that cash.'; }
  tr.give.forEach(function (n) { g.owner[n] = tr.to; });
  tr.want.forEach(function (n) { g.owner[n] = tr.from; });
  if (a && b) { a.cash -= tr.cashGive; b.cash += tr.cashGive; b.cash -= tr.cashWant; a.cash += tr.cashWant; }
  propLog(g, 'Trade done: ' + (tr.give.join(', ') || 'nothing') + ' for ' + (tr.want.join(', ') || 'nothing') + (tr.cashGive ? ' plus ' + tr.cashGive : '') + '.');
  g.trade = null;
  return '';
}
function propMortValue(t) { return Math.floor((t.price || 0) / 2); }
function propUnmortCost(t) { return Math.ceil(propMortValue(t) * 1.1); }
function propIsMort(g, name) { return !!(g.mort && g.mort[name]); }
function propMortErr(g, pid, name) {
  const t = propTileByName(name);
  if (!t || (t.kind !== 'p' && t.kind !== 'st' && t.kind !== 'ut')) return 'That one cannot be mortgaged.';
  if (g.owner[name] !== pid) return 'That one is not yours.';
  if (propIsMort(g, name)) return 'Already mortgaged.';
  if (propHouses(g, name) > 0) return 'Sell the houses on it first.';
  const group = t.group ? propGroupTiles(t.group) : [];
  if (group.some(function (x) { return propHouses(g, x.name) > 0; })) return 'Sell the houses in that group first.';
  return '';
}
function propUnmortErr(g, pid, name) {
  const t = propTileByName(name);
  if (!t || !propIsMort(g, name)) return 'That one is not mortgaged.';
  if (g.owner[name] !== pid) return 'That one is not yours.';
  const seat = propSeatOf(g, pid);
  if (!seat || seat.cash < propUnmortCost(t)) return 'Not enough cash to buy it back.';
  return '';
}
function propMortgage(g, room, pid, name) {
  const err = propMortErr(g, pid, name);
  if (err) return err;
  const t = propTileByName(name);
  const seat = propSeatOf(g, pid);
  g.mort = g.mort || {};
  g.mort[name] = true;
  seat.cash += propMortValue(t);
  propLog(g, propNameOf(room, pid) + ' mortgaged ' + name + ' for ' + propMortValue(t) + '.');
  return '';
}
function propUnmortgage(g, room, pid, name) {
  const err = propUnmortErr(g, pid, name);
  if (err) return err;
  const t = propTileByName(name);
  const seat = propSeatOf(g, pid);
  seat.cash -= propUnmortCost(t);
  delete g.mort[name];
  propLog(g, propNameOf(room, pid) + ' bought ' + name + ' back for ' + propUnmortCost(t) + '.');
  return '';
}
function propBuild(g, room, pid, name) {
  const err = propBuildErr(g, pid, name);
  if (err) return err;
  const t = propTileByName(name);
  const seat = propSeatOf(g, pid);
  const cost = propHousePrice(t);
  seat.cash -= cost;
  g.houses[name] = propHouses(g, name) + 1;
  propLog(g, propNameOf(room, pid) + ' built ' + (g.houses[name] >= PROP_HOUSE_MAX ? 'a hotel' : 'a house') + ' on ' + name + ' for ' + cost + '.');
  return '';
}
function propSell(g, room, pid, name) {
  const err = propSellErr(g, pid, name);
  if (err) return err;
  const t = propTileByName(name);
  const seat = propSeatOf(g, pid);
  const back = Math.floor(propHousePrice(t) / 2);
  seat.cash += back;
  g.houses[name] = propHouses(g, name) - 1;
  if (g.houses[name] <= 0) delete g.houses[name];
  propLog(g, propNameOf(room, pid) + ' sold a house back on ' + name + ' for ' + back + '.');
  return '';
}
// a player who cannot pay is not out on the spot: the debt is held until they raise it or declare bankruptcy
function propCharge(g, room, seat, amount, toPid, why) {
  if (!seat || amount <= 0) return 'paid';
  if (seat.cash >= amount) {
    seat.cash -= amount;
    const to = toPid ? propSeatOf(g, toPid) : null;
    if (to) to.cash += amount;
    return 'paid';
  }
  g.debt = { pid: seat.pid, amount: amount, to: toPid || null, why: why || 'pay', at: Date.now() };
  g.phase = 'debt';
  propLog(g, propNameOf(room, seat.pid) + ' owes ' + amount + ' and must raise it.');
  return 'debt';
}
function propSettle(g, room) {
  const d = g.debt;
  if (!d) return 'none';
  const seat = propSeatOf(g, d.pid);
  if (!seat) { g.debt = null; return 'none'; }
  if (seat.cash < d.amount) return 'short';
  seat.cash -= d.amount;
  if (d.split && d.split.length) {
    d.split.forEach(function (x) { const c = propSeatOf(g, x.pid); if (c) c.cash += x.amount; });
  } else {
    const to = d.to ? propSeatOf(g, d.to) : null;
    if (to) to.cash += d.amount;
  }
  propLog(g, propNameOf(room, seat.pid) + ' paid ' + d.amount + '.');
  g.debt = null;
  g.phase = 'roll';
  propNext(g, room);
  return 'settled';
}
function propBankrupt(g, room, pid) {
  const seat = propSeatOf(g, pid);
  if (!seat || seat.out) return 'not in the game';
  const d = g.debt;
  const to = d && d.to ? propSeatOf(g, d.to) : null;
  const split = d && d.split && d.split.length ? d.split.slice() : null;
  if (split) {
    const paidTotal = Math.max(0, seat.cash);
    const wantTotal = split.reduce(function (n, x) { return n + x.amount; }, 0) || 1;
    split.forEach(function (x) {
      const c = propSeatOf(g, x.pid);
      if (c) c.cash += Math.floor(paidTotal * x.amount / wantTotal);
    });
  }
  Object.keys(g.owner).forEach(function (k) {
    if (g.owner[k] !== pid) return;
    const h = g.houses ? (g.houses[k] || 0) : 0;
    if (h) {
      if (to) to.cash += Math.floor(propHousePrice(propTileByName(k)) / 2) * h;
      delete g.houses[k];
    }
    const heir = to || (split ? (split.slice().sort(function (a, b) { return b.amount - a.amount; })[0] && propSeatOf(g, split.slice().sort(function (a, b) { return b.amount - a.amount; })[0].pid)) : null);
    if (heir) g.owner[k] = heir.pid;
    else { delete g.owner[k]; if (g.mort) delete g.mort[k]; }
  });
  if (to) to.cash += Math.max(0, seat.cash);
  seat.cash = 0;
  seat.out = true;
  g.debt = null;
  const heirPid = to ? to.pid : (split ? split.slice().sort(function (a, b) { return b.amount - a.amount; })[0].pid : null);
  propLog(g, propNameOf(room, pid) + (heirPid ? ' is bankrupt. Everything goes to ' + propNameOf(room, heirPid) + '.' : ' is bankrupt and out of the game.'));
  const alive = g.seats.filter(function (x) { return !x.out; });
  if (alive.length <= 1) {
    g.phase = 'over';
    g.winner = alive[0] ? alive[0].pid : null;
    if (alive[0]) propLog(g, propNameOf(room, alive[0].pid) + ' is the last one standing.');
  } else {
    g.phase = 'roll';
    propNext(g, room);
  }
  return '';
}
function propBust(g, room) {
  let changed = false;
  g.seats.forEach(function (s) {
    if (!s.out && s.cash < 0) {
      s.out = true;
      propRelease(g, s.pid);
      propLog(g, propNameOf(room, s.pid) + ' is out of cash.');
      changed = true;
    }
  });
  if (!changed) return;
  const alive = g.seats.filter(function (s) { return !s.out; });
  if (alive.length <= 1) {
    g.phase = 'over';
    g.winner = alive[0] ? alive[0].pid : null;
    if (alive[0]) propLog(g, propNameOf(room, alive[0].pid) + ' is the last one standing.');
  }
}
function propCardDebt(g, room, seat) {
  if (!seat) return;
  const split = seat.splitDebt;
  seat.splitDebt = null;
  if (split && split.length) {
    const total = split.reduce(function (n, x) { return n + x.amount; }, 0);
    g.debt = { pid: seat.pid, amount: total, to: null, split: split, why: 'card', at: Date.now() };
    g.phase = 'debt';
    propLog(g, propNameOf(room, seat.pid) + ' owes ' + total + ' and must raise it.');
    return;
  }
  if (seat.cash >= 0) return;
  g.debt = { pid: seat.pid, amount: -seat.cash, to: null, why: 'card', at: Date.now() };
  seat.cash = 0;
  g.phase = 'debt';
  propLog(g, propNameOf(room, seat.pid) + ' owes ' + g.debt.amount + ' and must raise it.');
}
function propDeckDraw(g, room, seat, name, which, cards) {
  const card = cards[Math.floor(Math.random() * cards.length)];
  if (!card) return;
  const others = g.seats.filter(function (s) { return s.pid !== seat.pid && !s.out; });
  let delta = 0;
  if (card.cash) delta = card.cash;
  else if (card.each) {
    if (card.each < 0) {
      const owed = -card.each * others.length;
      if (seat.cash >= owed) {
        delta = card.each * others.length;
        others.forEach(function (o) { o.cash -= card.each; });
      } else {
        seat.splitDebt = others.map(function (o) { return { pid: o.pid, amount: -card.each }; });
        delta = 0;
      }
    } else {
      let got = 0;
      others.forEach(function (o) { const pay = Math.min(o.cash, card.each); o.cash -= pay; got += pay; });
      delta = got;
    }
  } else if (card.perProp) {
    const n = PROP_TILES.filter(function (t) { return t.price && g.owner[t.name] === seat.pid; }).length;
    delta = card.perProp * n;
    if (card.cap && Math.abs(delta) > card.cap) delta = delta > 0 ? card.cap : -card.cap;
  }
  seat.cash += delta;
  g.card = { deck: which, text: card.text, text_ar: card.ar || '', delta: delta, name: name, at: Date.now() };
  propLog(g, name + ' drew ' + (which === 'hazz' ? 'Hazz' : 'Sobhiye') + ': ' + card.text + (delta ? ' (' + (delta > 0 ? '+' : '') + delta + ')' : ''));
  if (card.start) {
    seat.pos = 0;
    seat.cash += PROP_PASS_GO;
    propLog(g, name + ' goes back to Start and collects ' + PROP_PASS_GO + '.');
  } else if (card.back || card.fwd) {
    seat.pos = (seat.pos + (card.fwd || -card.back) + PROP_TILES.length) % PROP_TILES.length;
    propLog(g, name + ' moved to ' + PROP_TILES[seat.pos].name + '.');
    propResolve(g, room, seat, name, 1, true);
  } else if (card.favour) {
    if (!seat.held) seat.held = [];
    seat.held.push({ k: card.favour, text: card.text });
  }
  propCardDebt(g, room, seat);
}
function propSobhiye(g, room, seat, name) {
  const card = propDrawCard(g, 'sob');
  if (!card) return;
  const others = g.seats.filter(function (s) { return s.pid !== seat.pid && !s.out; });
  let delta = 0;
  if (card.cash) delta = card.cash;
  else if (card.each) {
    if (card.each < 0) {
      const owed = -card.each * others.length;
      if (seat.cash >= owed) {
        delta = card.each * others.length;
        others.forEach(function (o) { o.cash -= card.each; });
      } else {
        seat.splitDebt = others.map(function (o) { return { pid: o.pid, amount: -card.each }; });
        delta = 0;
      }
    } else {
      let got = 0;
      others.forEach(function (o) { const pay = Math.min(o.cash, card.each); o.cash -= pay; got += pay; });
      delta = got;
    }
  } else if (card.perProp) {
    const n = PROP_TILES.filter(function (t) { return t.price && g.owner[t.name] === seat.pid; }).length;
    delta = card.perProp * n;
    if (card.cap && Math.abs(delta) > card.cap) delta = delta > 0 ? card.cap : -card.cap;
  }
  seat.cash += delta;
  g.card = { deck: 'sob', text: card.text, text_ar: card.ar || '', delta: delta, name: name, at: Date.now() };
  propLog(g, name + ' drew Sobhiye: ' + card.text + (delta ? ' (' + (delta > 0 ? '+' : '') + delta + ')' : ''));
  if (card.back || card.fwd) {
    seat.pos = (seat.pos + (card.fwd || -card.back) + PROP_TILES.length) % PROP_TILES.length;
    propLog(g, name + ' moved to ' + PROP_TILES[seat.pos].name + '.');
    propResolve(g, room, seat, name, 1, true);
  }
  propCardDebt(g, room, seat);
}
function propWasta(g, room, seat, name) {
  const card = propDrawCard(g, 'was');
  if (!card) return;
  if (!seat.held) seat.held = [];
  if (seat.held.length >= 2) { const gone = seat.held.shift(); propLog(g, name + ' lets a favour go: ' + gone.text); }
  seat.held.push(card);
  g.card = { deck: 'was', text: card.text, name: name, held: true, at: Date.now() };
  propLog(g, name + ' drew Wasta: ' + card.text);
}
function propResolve(g, room, seat, name, roll, noChain) {
  const tile = PROP_TILES[seat.pos];
  const buyable = tile.kind === 'p' || tile.kind === 'st' || tile.kind === 'ut';
  if (tile.kind === 'fee' && tile.name === 'Zahmeh') {
    seat.zahmeh = true;
    propLog(g, name + ' is stuck in Zahmeh traffic. The next roll is halved.');
  } else if (tile.kind === 'fee') {
    if (propUse(g, seat, 'baladiye') || propUse(g, seat, 'jomrok')) {
      propLog(g, name + ' called in a favour and the ' + tile.name + ' fee is cancelled.');
    } else {
      const paidFee = propCharge(g, room, seat, tile.amount, null, tile.name);
      propLog(g, name + (paidFee === 'paid' ? ' paid ' : ' owes ') + tile.amount + ' at ' + tile.name + '.');
      if (paidFee === 'debt') return 'debt';
    }
  } else if (tile.kind === 'powercut') {
    seat.jail = 2;
    g.door = { mode: 'in', at: Date.now(), name: name };
    propLog(g, name + ' hit a power cut and is sitting in the dark for 2 turns.');
  } else if (tile.kind === 'tax' || tile.kind === 'hospital' || (tile.kind === 'corner' && tile.amount)) {
    if (propUse(g, seat, 'baladiye') || propUse(g, seat, 'jomrok')) {
      propLog(g, name + ' called in a favour and the ' + tile.name + ' fee is cancelled.');
    } else {
      const paidTax = propCharge(g, room, seat, tile.amount, null, tile.name);
      propLog(g, name + ' landed on ' + tile.name + (paidTax === 'paid' ? ' and paid ' : ' and owes ') + tile.amount + '.');
      if (paidTax === 'debt') return 'debt';
    }
    if (!noChain && tile.name === 'Mazout') propSobhiye(g, room, seat, name);
    if (!noChain && (tile.name === 'Matar' || tile.name === 'Mostashfa')) propWasta(g, room, seat, name);
  } else if (tile.name === 'Generator shop') {
    const owned = PROP_TILES.filter(function (t) { return t.kind === 'p' && g.owner[t.name] === seat.pid && !(g.gen && g.gen[t.name]); });
    owned.sort(function (a, b) { return (b.rent || 0) - (a.rent || 0); });
    if (!owned.length) { propLog(g, name + ' stopped at the generator shop, but has no place without one.'); }
    else if (seat.cash < PROP_GEN_PRICE) { propLog(g, name + ' cannot afford a generator (' + PROP_GEN_PRICE + ').'); }
    else {
      g.gen = g.gen || {};
      g.gen[owned[0].name] = seat.pid;
      seat.cash -= PROP_GEN_PRICE;
      propLog(g, name + ' bought a generator for ' + owned[0].name + ' (' + PROP_GEN_PRICE + '). It charges double in a power cut.');
    }
  } else if (tile.kind === 'card') {
    propSobhiye(g, room, seat, name);
  } else if (tile.kind === 'card2') {
    propDeckDraw(g, room, seat, name, 'hazz', PROP_HAZZ);
  } else if (buyable) {
    const owner = g.owner[tile.name];
    if (!owner) {
      let price = tile.price;
      if (propUse(g, seat, 'sell')) {
        price = Math.round(tile.price * 0.75);
        propLog(g, name + ' has a neighbour who wants to sell: ' + tile.name + ' drops to ' + price + '.');
      }
      if (seat.cash >= price) {
        g.phase = 'buy'; g.pending = seat.pos; g.pendPrice = price;
        propLog(g, name + ' landed on ' + tile.name + '. Nobody owns it yet. ' + price + ' to buy.');
        return 'buy';
      }
      propLog(g, name + ' landed on ' + tile.name + ' but cannot afford it.');
    } else if (owner === seat.pid) {
      propLog(g, name + ' landed on their own ' + tile.name + '. Nothing to pay.');
    } else {
      const holder = propSeatOf(g, owner);
      {
        let rent = propRent(g, tile, roll);
        if (propCut(g)) {
          if (g.gen && g.gen[tile.name]) { rent = rent * 2; propLog(g, 'Power cut, but ' + tile.name + ' has a generator: double rent.'); }
          else { rent = 0; propLog(g, 'Power cut. ' + tile.name + ' has no generator, so no rent.'); }
        }
        if (propUse(g, seat, 'family')) { rent = Math.round(rent / 2); propLog(g, name + ' called in family: half the rent.'); }
        if (holder && propUse(g, holder, 'smile')) { rent = Math.round(rent * 1.5); propLog(g, propNameOf(room, owner) + ' collects with a smile: half again.'); }
        if (rent > 0 && holder && seat.haggleLap !== (seat.lap || 0)) {
          g.phase = 'haggle';
          g.haggle = { rent: rent, to: owner, toName: propNameOf(room, owner), tile: tile.name, name: name, paid: 0, dice: 0 };
          propLog(g, name + ' owes ' + rent + ' rent at ' + tile.name + '. Haggle, or pay.');
          return 'haggle';
        }
        const paidRent = propCharge(g, room, seat, rent, owner, 'rent');
        propLog(g, name + (paidRent === 'paid' ? ' paid ' : ' owes ') + rent + ' rent to ' + propNameOf(room, owner) + ' at ' + tile.name + (tile.kind === 'p' && propGroupCount(g, tile.group, owner) === propGroupSize(tile.group) ? ' (whole group, double).' : '.'));
        if (paidRent === 'debt') return 'debt';
      }
    }
  } else if (tile.kind === 'jail') {
    seat.jail = PROP_JAIL_TURNS;
    g.door = { mode: 'in', at: Date.now(), name: name };
    propLog(g, name + ' landed on Chorta and is held in Roumieh for ' + PROP_JAIL_TURNS + ' turns.');
  } else {
    propLog(g, name + ' landed on ' + tile.name + '. ' + (tile.note || ''));
  }
  propBust(g, room);
  return 'ok';
}
function propRoll(room) {
  const g = propRoom(room);
  const seats = propSeats(room);
  const seat = seats[g.turn];
  if (!seat || seat.out) { propNext(g, room); return null; }
  const die1 = 1 + Math.floor(Math.random() * 6);
  const die2 = 1 + Math.floor(Math.random() * 6);
  let roll = die1 + die2;
  g.dice = roll;
  g.dice2 = [die1, die2];
  const name = propNameOf(room, seat.pid);
  if (seat.zahmeh) {
    seat.zahmeh = false;
    const halved = Math.max(1, Math.ceil(roll / 2));
    propLog(g, name + ' is still in Zahmeh traffic: ' + roll + ' becomes ' + halved + '.');
    roll = halved;
    g.dice = roll;
  }
  if (seat.jail > 0) {
    if (die1 === 6 || die2 === 6) {
      seat.jail = 0;
      g.door = { mode: 'out', at: Date.now(), name: name };
      propLog(g, name + ' rolled a six and the power came back.');
    } else {
      seat.jail -= 1;
      if (seat.jail <= 0) { seat.jail = 0; g.door = { mode: 'out', at: Date.now(), name: name }; propLog(g, name + ' sat out the cut and the power is back.'); }
      else {
        propLog(g, name + ' is still in the dark, ' + seat.jail + (seat.jail === 1 ? ' turn' : ' turns') + ' left.');
        propNext(g, room);
        return { dice: roll, seat: seat, jail: true };
      }
    }
  }
  const doubled = die1 === die2 && !(seat.jail > 0);
  const before = seat.pos;
  seat.pos = (seat.pos + roll) % PROP_TILES.length;
  if (before + roll >= PROP_TILES.length) { seat.cash += PROP_PASS_GO; seat.lap = (seat.lap || 0) + 1; propLog(g, name + ' passed Start and collected ' + PROP_PASS_GO + '.'); }
  const res = propResolve(g, room, seat, name, roll);
  if (PROP_TILES[seat.pos].name === 'Matar') propWasta(g, room, seat, name);
  if (res === 'buy' || res === 'haggle') return { dice: roll, seat: seat };
  propBust(g, room);
  if (!seat.out && doubled) {
    propLog(g, name + ' rolled doubles (' + die1 + ' and ' + die2 + ') and rolls again.');
    g.phase = 'roll'; g.pending = null; g.pendPrice = 0;
    return { dice: roll, seat: seat, doubles: true };
  }
  if (!seat.out && propUse(g, seat, 'call')) {
    propLog(g, name + ' used one phone call and rolls again.');
    g.phase = 'roll'; g.pending = null; g.pendPrice = 0;
    return { dice: roll, seat: seat };
  }
  propNext(g, room);
  return { dice: roll, seat: seat };
}
function propState(room, pid) {
  const g = propRoom(room);
  const seats = propSeats(room);
  const me = pid || (room.players[0] && room.players[0].id);
  const turnSeat = seats[g.turn] || null;
  const pend = g.pending === null ? null : PROP_TILES[g.pending];
  const ownerSeat = pend && g.owner[pend.name] ? propSeatOf(g, g.owner[pend.name]) : null;
  return {
    tiles: PROP_TILES.map(function (t, i) {
      const own = g.owner[t.name] || null;
      const os = own ? propSeatOf(g, own) : null;
      const full = !!own && t.kind === 'p' && propGroupCount(g, t.group, own) === propGroupSize(t.group);
      const rentNow = (t.kind === 'p' || t.kind === 'st' || t.kind === 'ut') ? propRent(g, t, 1) : (t.rent || 0);
      const rentLabel = t.kind === 'ut' ? (propOwnedCount(g, 'ut', own) > 1 ? '10×' : '4×') : String(rentNow);
      return { i: i, kind: t.kind, name: t.name, sn: t.sn || '', group: t.group || '', price: t.price || 0, rent: t.rent || 0, rentNow: rentNow, rentLabel: rentLabel, fullGroup: full, amount: t.amount || 0, owner: own, ownerColour: os ? os.colour : '', ownerName: own ? propNameOf(room, own) : '', gen: !!(g.gen && g.gen[t.name]), houses: propHouses(g, t.name), housePrice: propHousePrice(t), canBuild: !propBuildErr(g, me, t.name), canSell: !propSellErr(g, me, t.name), mortgaged: propIsMort(g, t.name), mortValue: propMortValue(t), unmortCost: propUnmortCost(t), canMortgage: !propMortErr(g, me, t.name), canUnmortgage: !propUnmortErr(g, me, t.name), tradeable: (t.kind === 'p' || t.kind === 'st' || t.kind === 'ut') && propHouses(g, t.name) === 0 };
    }),
    seats: seats.map(function (s) { return { pid: s.pid, name: propNameOf(room, s.pid), colour: s.colour, pos: s.pos, cash: Math.max(0, s.cash), net: Math.max(0, propWorth(g, s.pid)), out: s.out, jail: s.jail || 0 }; }),
    debt: g.debt ? { pid: g.debt.pid, amount: g.debt.amount, name: propNameOf(room, g.debt.pid) } : null,
    turnPid: turnSeat ? turnSeat.pid : null,
    turnName: turnSeat ? propNameOf(room, turnSeat.pid) : '',
    turnColour: turnSeat ? turnSeat.colour : '',
    myTurn: !!turnSeat && turnSeat.pid === me,
    myJail: turnSeat ? (turnSeat.jail || 0) : 0,
    auction: g.auction ? { name: g.auction.name, high: g.auction.high, byName: g.auction.byName, min: Math.max(g.auction.min, g.auction.high + 10), mine: g.auction.order[g.auction.idx] === me, idx: g.auction.idx, count: g.auction.order.length, passed: (g.auction.passed || []).length } : null,
    trade: g.trade ? { from: g.trade.from, fromName: g.trade.fromName, to: g.trade.to, toName: g.trade.toName, give: g.trade.give, want: g.trade.want, cashGive: g.trade.cashGive, cashWant: g.trade.cashWant, n: g.trade.n, mine: g.trade.to === me } : null,
    jailTurns: PROP_JAIL_TURNS,
    jailFee: PROP_JAIL_FEE,
    myCash: turnSeat ? turnSeat.cash : 0,
    dice: g.dice,
    dice2: g.dice2 || null,
    phase: g.phase,
    pending: g.pending,
    pendingName: pend ? pend.name : '',
    pendingPrice: pend ? (g.pendPrice || pend.price) : 0,
    card: g.card || null,
    door: g.door || null,
    myHeld: (turnSeat && turnSeat.held ? turnSeat.held : []).map(function (c) { return { k: c.k, text: c.text }; }),
    held: seats.map(function (s) { return { pid: s.pid, cards: (s.held || []).map(function (c) { return c.text; }) }; }),
    pendingOwnerName: ownerSeat ? propNameOf(room, ownerSeat.pid) : '',
    round: g.round,
    cut: propCut(g),
    cutNext: propCutNext(g),
    cutRounds: PROP_CUT_ROUNDS,
    gen: g.gen || {},
    cutNow: propCut(g),
    haggle: g.haggle || null,
    myHaggle: g.phase === 'haggle' && turnSeat && turnSeat.pid === me,
    roundLimit: PROP_ROUND_LIMIT,
    winner: g.winner,
    winnerName: g.winner ? propNameOf(room, g.winner) : '',
    last: g.log.slice(-3).map(function (x) { return x.text; })
  };
}

// ---- x o and hangman ---------------------------------------------------
const XO_LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
// ---- Insan Hayawan Jamad: the Lebanese word game -----------------------
const IHJ_CATS = [
  { id: 'insan', en: 'Person', ar: '\u0625\u0646\u0633\u0627\u0646' },
  { id: 'hayawan', en: 'Animal', ar: '\u062d\u064a\u0648\u0627\u0646' },
  { id: 'jamad', en: 'Object', ar: '\u062c\u0645\u0627\u062f' },
  { id: 'nabat', en: 'Plant', ar: '\u0646\u0628\u0627\u062a' },
  { id: 'balad', en: 'Place', ar: '\u0628\u0644\u062f' }
];
// the drawn letter has to be the first letter of the answer, with the Arabic letter shapes folded together
const IHJ_FOLD = { '\u0623': '\u0627', '\u0625': '\u0627', '\u0622': '\u0627', '\u0629': '\u0647', '\u0649': '\u064a', '\u0626': '\u064a', '\u0624': '\u0648' };
function ihjFirst(v) {
  const s = String(v || '').trim().replace(/^[\s'"\u2018\u2019\u201c\u201d\u060c.,\-\u2013]+/, '');
  const ch = Array.from(s)[0] || '';
  return IHJ_FOLD[ch] || ch.toLowerCase();
}
function ihjLetterOk(v, letter) {
  if (!v) return false;
  return ihjFirst(v) === (IHJ_FOLD[letter] || String(letter || '').toLowerCase());
}
const IHJ_LETTERS = ['\u0623','\u0628','\u062a','\u062b','\u062c','\u062d','\u062e','\u062f','\u0631','\u0632','\u0633','\u0634','\u0635','\u0636','\u0637','\u0639','\u063a','\u0641','\u0642','\u0643','\u0644','\u0645','\u0646','\u0647','\u0648','\u064a'];
const IHJ_LETTERS_EN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
function ihjInit() { return { letter: '', phase: 'pick', answers: {}, scores: {}, round: 0, stopAt: 0, stoppedBy: '', cats: [], used: [], last: null }; }
function ihjRoom(room) { if (!room.ihj) room.ihj = ihjInit(); return room.ihj; }
function ihjCats(g) { return (g.cats && g.cats.length) ? g.cats : IHJ_CATS.slice(); }
function ihjScore(g, room) {
  const ids = room.players.map(function (p) { return p.id; });
  const cats = ihjCats(g);
  const norm = function (v) { return String(v || '').trim().replace(/\s+/g, ' ').toLowerCase(); };
  const table = {}, gained = {};
  ids.forEach(function (id) { gained[id] = 0; });
  cats.forEach(function (c) {
    const vals = ids.map(function (id) { return { id: id, v: norm((g.answers[id] || {})[c.id] || '') }; });
    const letter = g.letter || '';
    const counts = {};
    vals.forEach(function (x) { if (x.v) counts[x.v] = (counts[x.v] || 0) + 1; });
    table[c.id] = vals.map(function (x) {
      const shown = String((g.answers[x.id] || {})[c.id] || '').trim().replace(/\s+/g, ' ');
      const okLetter = ihjLetterOk(shown, letter);
      return { id: x.id, text: shown, bad: !!shown && !okLetter, pts: x.v ? (okLetter ? (counts[x.v] > 1 ? 5 : 10) : 0) : 0 };
    });
    table[c.id].forEach(function (x) { gained[x.id] += x.pts; });
  });
  ids.forEach(function (id) { g.scores[id] = (g.scores[id] || 0) + gained[id]; });
  g.last = { table: table, gained: gained };
  g.phase = 'reveal';
  g.stopAt = 0;
}
function ihjTick(room) {
  const g = ihjRoom(room);
  if (g.phase === 'stopping' && Date.now() >= (g.stopAt || 0)) ihjScore(g, room);
}
function ihjState(room, pid) {
  ihjTick(room);
  const g = ihjRoom(room);
  const ids = room.players.map(function (p) { return p.id; });
  return {
    letter: g.letter, phase: g.phase, round: g.round, cats: ihjCats(g),
    mine: (pid && g.answers[pid]) || {}, stoppedBy: g.stoppedBy,
    scores: ids.map(function (id) { return { id: id, name: propNameOf(room, id), pts: g.scores[id] || 0 }; }),
    last: g.last, stopAt: g.stopAt, twoPlayers: ids.length >= 2
  };
}
function xoInit() { return { picks: {}, marks: {}, board: [null,null,null,null,null,null,null,null,null], round: 0, winner: null, line: null, done: false, last: null, wins: {}, matchOver: false, turn: 'X' }; }
function xoRoom(room) { if (!room.xo) room.xo = xoInit(); return room.xo; }
function xoMarks(room) {
  const x = xoRoom(room);
  const ids = room.players.map(function (p) { return p.id; });
  if (ids[0]) x.marks[ids[0]] = 'X';
  if (ids[1]) x.marks[ids[1]] = 'O';
  return x.marks;
}
function xoState(room, pid) {
  const x = xoRoom(room);
  const marks = xoMarks(room);
  const ids = room.players.map(function (p) { return p.id; });
  const me = pid || ids[0];
  const opp = ids.filter(function (i) { return i !== me; })[0] || null;
  return {
    board: x.board, round: x.round, winner: x.winner, line: x.line, done: x.done, last: x.last,
    mark: marks[me] || 'X', oppMark: marks[opp] || 'O',
    oppBot: !!(opp && (room.players.filter(function (x) { return x.id === opp; })[0] || {}).bot),
    myWins: x.wins[me] || 0, oppWins: x.wins[opp] || 0, matchOver: !!x.matchOver,
    myPick: x.picks[me] == null ? null : x.picks[me],
    oppPicked: x.picks[opp] == null ? false : true,
    twoPlayers: ids.length >= 2,
    turn: x.turn || 'X',
    myTurn: (marks[me] || 'X') === (x.turn || 'X')
  };
}
function xoCheck(board) {
  for (let i = 0; i < XO_LINES.length; i++) {
    const l = XO_LINES[i];
    if (board[l[0]] && board[l[0]] === board[l[1]] && board[l[0]] === board[l[2]] && board[l[0]] !== '#') return { winner: board[l[0]], line: l };
  }
  if (board.every(function (c) { return !!c; })) return { winner: 'draw', line: null };
  return null;
}
function xoResolve(room) {
  const x = xoRoom(room);
  const ids = room.players.map(function (p) { return p.id; });
  if (ids.length < 2) return;
  if (x.picks[ids[0]] == null || x.picks[ids[1]] == null) return;
  const a = x.picks[ids[0]], b = x.picks[ids[1]];
  const marks = xoMarks(room);
  if (a === b) { if (!x.board[a]) x.board[a] = '#'; x.last = { clash: a }; }
  else {
    if (!x.board[a]) x.board[a] = marks[ids[0]];
    if (!x.board[b]) x.board[b] = marks[ids[1]];
    x.last = { a: a, b: b };
  }
  x.picks = {};
  x.round += 1;
  const res = xoCheck(x.board);
  if (res) {
    x.winner = res.winner; x.line = res.line; x.done = true;
    if (res.winner !== 'draw') {
      const wid = ids.filter(function (i) { return marks[i] === res.winner; })[0];
      if (wid) x.wins[wid] = (x.wins[wid] || 0) + 1;
      const other = ids.filter(function (i) { return i !== wid; })[0];
      if (x.wins[wid] >= 2) x.matchOver = true;
    }
  }
}

const HANG_WORDS = [
  ['anchor','a thing on a boat'],['baker','a job'],['basket','a thing'],['beacon','a thing by the sea'],['bottle','a thing'],
  ['bridge','a place'],['butter','a thing in a kitchen'],['candle','a thing'],['canvas','a thing'],['captain','a job'],
  ['carpet','a thing in a room'],['castle','a place'],['cellar','a place'],['circle','a shape'],['cloud','a thing in the sky'],
  ['coffee','a drink'],['copper','a metal'],['coral','a thing in the sea'],['cotton','a fabric'],['cricket','an animal or a game'],
  ['dinner','a meal'],['donkey','an animal'],['dragon','a creature'],['drawer','a thing in a kitchen'],['engine','a machine'],
  ['fabric','a material'],['feather','a thing on a bird'],['fiddle','an instrument'],['finger','a part of you'],['forest','a place'],
  ['garden','a place'],['gravel','a material'],['guitar','an instrument'],['hammer','a tool'],['harbor','a place'],
  ['helmet','a thing you wear'],['island','a place'],['jacket','a thing you wear'],['kettle','a thing in a kitchen'],['ladder','a thing'],
  ['lantern','a thing that gives light'],['leather','a material'],['lemon','a fruit'],['letter','a thing you send'],['marble','a material or a toy'],
  ['meadow','a place'],['mitten','a thing you wear'],['monkey','an animal'],['needle','a thing you sew with'],['orange','a fruit'],
  ['paddle','a thing for a boat'],['pepper','a spice'],['pillow','a thing in a bed'],['pirate','a person'],['planet','a place in the sky'],
  ['pocket','a part of your clothes'],['potion','a thing in a story'],['puzzle','a game'],['rabbit','an animal'],['ribbon','a thing'],
  ['rocket','a machine'],['saddle','a thing for a horse'],['sailor','a job'],['school','a place'],['shadow','a thing you cast'],
  ['shovel','a tool'],['silver','a metal'],['singer','a job'],['socket','a thing on a wall'],['spider','an animal'],
  ['spring','a season'],['stable','a building'],['stairs','a thing you climb'],['sunset','a time of day'],['table','a thing in a room'],
  ['tailor','a job'],['teapot','a thing in a kitchen'],['thunder','weather'],['ticket','a thing you buy'],['tiger','an animal'],
  ['timber','a material'],['tomato','a fruit'],['tower','a building'],['travel','a thing you do'],['tunnel','a place'],
  ['velvet','a fabric'],['village','a place'],['violin','an instrument'],['voyage','a journey'],['wagon','a thing with wheels'],
  ['walnut','a nut'],['window','a part of a room'],['winter','a season'],['wizard','a person in a story'],['yellow','a colour']
];
// Arabizi: how Lebanese actually write. Digits stand in for letters - 3 for ع, 2 for ء/ق,
// 5 for خ, 7 for ح, 9 for ق, 8 for غ - so the letter grid has to offer them.
const HANG_WORDS_AB = [
  ['kebbe','أكل'],['tabbouli','أكل'],['man2oushe','أكل'],['7ummus','أكل'],['falafel','أكل'],
  ['mlou7iye','أكل'],['bazella','أكل'],['khebez','أكل'],['zaytoun','أكل'],['labne','أكل'],
  ['2ahwe','شراب'],['shay','شراب'],['7alib','شراب'],['3asir','شراب'],['may','شراب'],
  ['ba7r','مكان'],['bayrout','مكان'],['loubnan','مكان'],['madrase','مكان'],['moustashfa','مكان'],
  ['dar','مكان'],['2asr','مكان'],['jabal','مكان'],['sou2','مكان'],['mataar','مكان'],
  ['2amar','شي بالسما'],['shames','شي بالسما'],['najme','شي بالسما'],['ghayme','شي بالسما'],
  ['sayyara','شي'],['tayyara','شي'],['telefon','شي'],['miftah','شي'],['sa3a','شي'],
  ['2alam','شي'],['3arabi','شي'],['shanta','شي'],['mazbout','شي'],
  ['3asfour','حيوان'],['2attous','حيوان'],['kalb','حيوان'],['7san','حيوان'],['3anze','حيوان'],
  ['2alb','جسم'],['3ain','جسم'],['iid','جسم'],['sha3er','جسم'],['rijl','جسم'],
  ['tuffa7a','فاكهة'],['mawz','فاكهة'],['toot','فاكهة'],['battikh','فاكهة'],['3enab','فاكهة']
];
const HANG_WORDS_AR = [
  ['قمر','شي بالسما'],['بحر','مكان'],['بيت','مكان'],['كتاب','شي'],['تلفون','شي'],['قهوة','شراب'],['طاولة','شي بالغرفة'],
  ['كرسي','شي بالغرفة'],['شباك','شي بالبيت'],['مفتاح','شي'],['ساعة','شي'],['قلم','شي'],['صابون','شي'],['خبز','أكل'],
  ['ليمون','فاكهة'],['زيتون','أكل'],['بطيخ','فاكهة'],['مشمش','فاكهة'],['جزر','خضرة'],['بندورة','خضرة'],['بصل','خضرة'],
  ['قطة','حيوان'],['كلب','حيوان'],['عصفور','حيوان'],['سمكة','حيوان'],['فيل','حيوان'],['دب','حيوان'],['نحلة','حيوان'],
  ['شمس','بالسما'],['نجمة','بالسما'],['غيوم','بالسما'],['مطر','طقس'],['تلج','طقس'],['ريح','طقس'],['برق','طقس'],
  ['جبل','مكان'],['غابة','مكان'],['ساحة','مكان'],['مدرسة','مكان'],['مستشفى','مكان'],['مطار','مكان'],['مسبح','مكان'],
  ['بابور','شي'],['دراجة','شي'],['سيارة','شي'],['طيارة','شي'],['قطار','شي'],['تاكسي','شي'],
  ['حلاق','شغل'],['طباخ','شغل'],['نجار','شغل'],['سواق','شغل'],['مهندس','شغل'],['ممرضة','شغل'],
  ['زغير','صفة'],['كبير','صفة'],['حلو','صفة'],['سريع','صفة'],['دافي','صفة']
];
function hangInit() { return { mode: 'race', words: {}, cats: {}, guessed: {}, wrong: {}, done: false, winner: null, startedAt: 0, setter: null, lastSetter: null, hint: '' }; }
function hangRoom(room) { if (!room.hang) room.hang = hangInit(); return room.hang; }
function hangNormAr(w) {
  return String(w || '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')  // alef with hamza and madda -> alef
    .replace(/\u0649/g, '\u064A')                        // alef maqsura -> yeh
    .replace(/\u0624/g, '\u0648')                        // waw with hamza -> waw
    .replace(/\u0626/g, '\u064A');                       // yeh with hamza -> yeh
}
function hangWord(used, lang) {
  const isAr = String(lang || '').toLowerCase() === 'ar';
  // Arabic rooms deal Arabizi words, the way people here write
  const list = isAr ? HANG_WORDS_AB : HANG_WORDS;
  const pool = list.filter(function (w) { return used.indexOf(w[0]) === -1; });
  const pick = pool[Math.floor(Math.random() * pool.length)] || list[0];
  return { word: isAr ? String(pick[0]).toLowerCase() : pick[0], cat: pick[1] };
}
function roomIsAr(room) {
  if (String(room.lang || '').toLowerCase() === 'ar') return true;
  return (room.players || []).some(function (p) { return String(p.lang || '').toLowerCase() === 'ar'; });
}
function hangSetup(room) {
  const h = hangRoom(room);
  const ids = room.players.map(function (p) { return p.id; });
  if (ids.length < 2) return;
  if (h.mode === 'set') return;
  if (h.words[ids[0]] && h.words[ids[1]]) return;
  const dealLang = roomIsAr(room) ? 'ar' : 'en';
  const w1 = hangWord([], dealLang);
  const w2 = hangWord([w1.word], dealLang);
  h.words[ids[0]] = hangNormAr(w1.word);
  h.words[ids[1]] = hangNormAr(w2.word);
  h.cats = h.cats || {};
  h.cats[ids[0]] = w1.cat;
  h.cats[ids[1]] = w2.cat;
  h.startedAt = h.startedAt || Date.now();
}
function hangSolved(h, pid) {
  const w = h.words[pid] || '';
  const g = h.guessed[pid] || [];
  return !!w && w.split('').every(function (ch) { return g.indexOf(ch) > -1; });
}
function hangState(room, pid) {
  const h = hangRoom(room);
  const ids = room.players.map(function (p) { return p.id; });
  const me = pid || ids[0];
  const opp = ids.filter(function (i) { return i !== me; })[0] || null;
  const w = h.words[me] || '';
  const g = h.guessed[me] || [];
  const bad = h.wrong[me] || [];
  const setMode = h.mode === 'set';
  const setter = h.setter || null;
  const guesser = setMode ? (setter ? ids.filter(function (i) { return i !== setter; })[0] : null) : null;
  const nameOf = function (id) { const p = room.players.filter(function (x) { return x.id === id; })[0]; return p ? p.name : ''; };
  if (setMode && me !== guesser) {
    // the setter sees the word and the guesser's progress, never their own board
    return {
      mode: 'set', isSetter: true, twoPlayers: ids.length >= 2,
      setterName: nameOf(setter), guesserName: nameOf(guesser),
      lastSetter: h.lastSetter || null, iAmLastSetter: !!(h.lastSetter && h.lastSetter === me),
      waiting: !setter, word: h.words[guesser] || '', hint: h.hint || '',
      oppRevealed: guesser && h.words[guesser] ? (h.guessed[guesser] || []).filter(function (ch) { return h.words[guesser].indexOf(ch) > -1; }).length : 0,
      oppLen: guesser && h.words[guesser] ? h.words[guesser].length : 0,
      oppLives: guesser ? Math.max(0, 6 - ((h.wrong[guesser] || []).length)) : 6,
      done: h.done, winner: h.winner
    };
  }
  return {
    mode: setMode ? 'set' : 'race',
    isSetter: false,
    setterName: setter ? nameOf(setter) : '',
    lastSetter: h.lastSetter || null, iAmLastSetter: !!(h.lastSetter && h.lastSetter === me),
    waiting: setMode && !h.words[me],
    hint: setMode ? (h.hint || '') : '',
    word: w ? w.split('').map(function (ch) { return g.indexOf(ch) > -1 ? ch : '_'; }).join('') : '',
    cat: (h.cats && h.cats[me]) || '',
    oppRevealed: opp && h.words[opp] ? (h.guessed[opp] || []).filter(function (ch) { return h.words[opp].indexOf(ch) > -1; }).length : 0,
    oppLen: opp && h.words[opp] ? h.words[opp].length : 0,
    reveal: h.done ? (h.words[me] || '') : '',
    guessed: g.slice(), wrong: bad.slice(), lives: Math.max(0, 6 - bad.length),
    oppLives: opp ? Math.max(0, 6 - ((h.wrong[opp] || []).length)) : 6,
    oppSolved: opp ? hangSolved(h, opp) : false,
    arabic: /[\u0600-\u06FF]/.test(w || ''),
    done: h.done, winner: h.winner, twoPlayers: ids.length >= 2
  };
}

const PORT = process.env.PORT || 3000;

const rooms = new Map();
// a room seats the game's own count: everyone after that watches the table read-only
const GAME_SEATS = { cc: 2, xo: 2, c4: 2, hang: 2, bb: 2, escape: 2, ludo: 4, sl: 4, beyti: 4, imposter: 8 };
function seatCap(game) { return GAME_SEATS[String(game || '')] || 12; }
function seatedPlayers(room) { return (room.players || []).filter(function (p) { return p && !p.watching; }); }
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const STORE = path.join(DATA_DIR, 'rooms.json');
const CLOSED_STORE = path.join(DATA_DIR, 'closed.json');
// ---- weekly leaderboard: a win per game per player, Monday to Sunday -------
const WEEKLY_STORE = path.join(DATA_DIR, 'weekly.json');
let weekly = {};
try { weekly = JSON.parse(fs.readFileSync(WEEKLY_STORE, 'utf8')) || {}; } catch (e) { weekly = {}; }
let weeklySaveT = null;
function weekKey(when) {
  const t = new Date(when || Date.now());
  const back = (t.getDay() + 6) % 7;
  const mon = new Date(t.getFullYear(), t.getMonth(), t.getDate() - back);
  return mon.getFullYear() + '-' + String(mon.getMonth() + 1).padStart(2, '0') + '-' + String(mon.getDate()).padStart(2, '0');
}
function weeklySave() {
  clearTimeout(weeklySaveT);
  weeklySaveT = setTimeout(function () {
    try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(WEEKLY_STORE, JSON.stringify(weekly)); } catch (e) {}
  }, 500);
}
function recordWin(game, name, playerId) {
  if (!game || !name || game === 'watch') return;
  const wk = weekKey();
  if (!weekly[wk]) weekly[wk] = {};
  if (!weekly[wk][game]) weekly[wk][game] = {};
  const rows = weekly[wk][game];
  const key = String(playerId || name);
  if (!rows[key]) rows[key] = { name: name, wins: 0, last: 0 };
  rows[key].name = name;
  rows[key].wins++;
  rows[key].last = Date.now();
  weeklySave();
}
function weeklyTop(game, n) {
  const wk = weekKey();
  const rows = (weekly[wk] && weekly[wk][game]) || {};
  return Object.keys(rows).map(function (k) { return rows[k]; })
    .sort(function (a, b) { return b.wins - a.wins || String(a.name).localeCompare(String(b.name)); })
    .slice(0, n || 10)
    .map(function (r) { return { name: r.name, wins: r.wins }; });
}
// one win counted per finished game: the state object remembers the winner it already counted
const WIN_SEEN = new WeakMap();
function scanWins() {
  rooms.forEach(function (room) {
    if (!room || !room.game || room.game === 'watch') return;
    const states = [room.cc, room.ludo, room.sl, room.c4, room.prop, room.xo, room.odd];
    for (let i = 0; i < states.length; i++) {
      const st = states[i];
      if (!st) continue;
      let w = st.winner;
      // xo stores its winner as the mark, X or O; the ledger needs the seat behind the mark
      if (st === room.xo && (w === 'X' || w === 'O')) {
        const marks = xoMarks(room);
        const seat = Object.keys(marks).filter(function (k) { return marks[k] === w; })[0];
        if (seat) w = seat;
      }
      if (st === room.odd && !w && st.matchWinner) w = st.matchWinner;
      if (!w) { WIN_SEEN.set(st, null); continue; }
      if (typeof w !== 'string' || w === 'draw') continue;
      if (WIN_SEEN.get(st) === w) continue;
      WIN_SEEN.set(st, w);
      const p = room.players.filter(function (x) { return x.id === w; })[0];
      if (p) {
        const fam = room.game === 'ccp' ? 'cc' : room.game;
        recordWin(fam, p.name, p.id);
        payGame(room, w, fam, room.code);
      }
      break;
    }
  });
}
setInterval(function () { try { scanWins(); } catch (e) {} }, 4000);

let closedCodes = [];
let saveTimer = null;
function loadClosed() {
  try {
    const list = JSON.parse(fs.readFileSync(CLOSED_STORE, 'utf8'));
    if (Array.isArray(list)) closedCodes = list.filter(function (c) { return typeof c === 'string'; }).slice(-500);
  } catch (e) {}
}
function markClosed(code) {
  if (closedCodes.indexOf(code) === -1) closedCodes.push(code);
  if (closedCodes.length > 500) closedCodes = closedCodes.slice(-500);
  try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(CLOSED_STORE, JSON.stringify(closedCodes)); } catch (e) {}
}

loadClosed();

// a staked public room that closes leaves a record, so the Finished tab has something real to show
var compLog = [];
var COMP_STORE = path.join(DATA_DIR, 'competitions.json');
try { compLog = JSON.parse(fs.readFileSync(COMP_STORE, 'utf8')) || []; } catch (e) { compLog = []; }
if (!Array.isArray(compLog)) compLog = [];
function saveComps() { try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(COMP_STORE, JSON.stringify(compLog.slice(-40))); } catch (e) {} }
function noteComp(room) {
  try {
    if (!room || !room.public) return;
    if (room.kind === 'watch' || room.game === 'watch') return;
    var stake = Number(room.stake) === 20 ? 20 : (Number(room.stake) === 5 ? 5 : 0);
    if (!stake) return;
    compLog.push({ code: room.code, name: room.name || 'Competition', game: room.game || 'nhie', stake: stake, players: (room.players || []).length, started: !!room.started, endedAt: Date.now() });
    if (compLog.length > 40) compLog.splice(0, compLog.length - 40);
    saveComps();
  } catch (e) {}
}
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
      if (typeof r.locked !== 'boolean') r.locked = false;
      // older rooms stored the two ideas separately: a locked room is a private room
      if (r.locked) r.public = false;
      r.locked = !r.public;
      if (!Array.isArray(r.lockedIn)) r.lockedIn = [];
      if (typeof r.started !== 'boolean') r.started = false;
      if (r.game !== 'tod' && r.game !== 'escape') r.game = 'nhie';
      if (r.game === 'escape' && !r.esc) r.esc = escInit();
      if (r.game === 'xo' && !r.xo) r.xo = xoInit();
      if (r.game === 'hang' && !r.hang) r.hang = hangInit();
      if (r.game === 'odd' && !r.odd) r.odd = oddInit();
      if (r.game === 'cc' && !r.cc) r.cc = ccInit();
      if (r.game === 'ludo' && !r.ludo) r.ludo = ludoInit();
      if (r.game === 'sl' && !r.sl) r.sl = slInit();
      if (r.game === 'c4' && !r.c4) r.c4 = c4Init();
      if (r.game === 'prop' && !r.prop) r.prop = propInit();
      if (r.game === 'escape' && r.esc && !r.esc.chapter) r.esc.chapter = 'lighthouse';
      if (r.game === 'escape' && r.esc && !r.esc.valve) r.esc.valve = { keeper: 0, visitor: 0 };
      if (r.game === 'escape' && r.esc && !r.esc.code) r.esc.code = { keeper: false, visitor: false };
      if (r.game === 'escape' && r.esc) { if (!r.esc.pressed) r.esc.pressed = { keeper: [], visitor: [] }; if (!r.esc.ready) r.esc.ready = { keeper: false, visitor: false }; }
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
          pinHash: r.pinHash || null, name: r.name || 'Room', public: !!r.public, locked: !!r.locked, lockedIn: r.lockedIn || [], started: !!r.started,
          game: r.game || 'nhie', mature: !!r.mature, category: r.category || 'popular', piles: r.piles || null, turnId: r.turnId || null, current: r.current || null, esc: r.game === 'escape' ? (r.esc || escInit()) : null, xo: r.game === 'xo' ? (r.xo || xoInit()) : null, hang: r.game === 'hang' ? (r.hang || hangInit()) : null, odd: r.game === 'odd' ? (r.odd || oddInit()) : null, cc: r.game === 'cc' ? (r.cc || ccInit()) : null, ludo: r.game === 'ludo' ? (r.ludo || ludoInit()) : null, sl: r.game === 'sl' ? (r.sl || slInit()) : null, c4: r.game === 'c4' ? (r.c4 || c4Init()) : null, prop: r.game === 'prop' ? (r.prop || propInit()) : null,
          index: r.index, chat: r.chat || [], mode: 'points', answeredCards: r.answeredCards, skippedCards: r.skippedCards, stats: r.stats || {},
          players: r.players.map(function (p) {
            return { id: p.id, name: p.name, avatar: p.avatar, photo: p.photo || null, answer: p.answer, score: p.score, bot: !!p.bot, botName: p.botName || '', botFace: p.botFace || '', seatColour: p.seatColour || '', nameColour: p.nameColour || '', tableSkin: p.tableSkin || '', have: p.have || 0, not: p.not || 0, truths: p.truths || 0, dares: p.dares || 0 };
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
  const bytes = crypto.randomBytes(5);
  let c = '';
  for (let i = 0; i < 5; i++) c += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  return rooms.has(c) ? newCode() : c;
}
function newPublicCode() {
  const bytes = crypto.randomBytes(5);
  let c = '';
  for (let i = 0; i < 5; i++) c += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  return rooms.has(c) ? newPublicCode() : c;
}
function cleanRoomName(v) { return String(v || '').replace(/\s+/g, ' ').trim().slice(0, 24); }
// ---- accounts plumbing ----
let DB_POOL = null;
let DB_READY = null;
function migrate(pool) {
  if (DB_READY) return DB_READY;
  DB_READY = (async function () {
    try {
      const fs2 = require('fs');
      const path2 = require('path');
      const sql = fs2.readFileSync(path2.join(__dirname, 'db', 'schema.sql'), 'utf8');
      try {
        await pool.query(sql);
      } catch (e1) {
        // one statement failing must not stop the rest: run them one by one
        const parts = sql.split(/;\s*\n/).map(function (s2) { return s2.trim(); }).filter(Boolean);
        for (let i = 0; i < parts.length; i++) {
          try { await pool.query(parts[i]); } catch (e2) { console.log('accounts: statement skipped -', e2.message); }
        }
      }
      console.log('accounts: schema is in place');
    } catch (e) {
      console.log('accounts: schema failed -', e.message);
      global.LAST_DB_ERR = String(e.message || e).slice(0, 300);
      DB_READY = null;
    }
  })();
  return DB_READY;
}
function dbPool() {
  if (!process.env.DATABASE_URL) return null;
  if (DB_POOL) return DB_POOL;
  try {
    const { Pool } = require('pg');
    // Supabase hands out a chain Node does not trust by default; the sslmode in the URL also
    // overrides an explicit ssl option, so take it out of the string first
    let cs = String(process.env.DATABASE_URL);
    let local = /localhost|127\.0\.0\.1/.test(cs);
    try { const pu = new URL(cs); pu.searchParams.delete('sslmode'); cs = pu.toString(); } catch (e) {}
    DB_POOL = new Pool({
      connectionString: cs,
      ssl: local ? false : { rejectUnauthorized: false },
      max: 4
    });
  } catch (e) { DB_POOL = null; }
  if (DB_POOL) migrate(DB_POOL);
  return DB_POOL;
}
function hashPassword(pass) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = crypto.scryptSync(String(pass), salt, 32).toString('hex');
  return 'scrypt$' + salt + '$' + key;
}
function checkPassword(pass, stored) {
  try {
    const parts = String(stored || '').split('$');
    if (parts.length !== 3) return false;
    const key = crypto.scryptSync(String(pass), parts[1], 32).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(key, 'hex'), Buffer.from(parts[2], 'hex'));
  } catch (e) { return false; }
}
function tokenFrom(req) {
  const h = String(req.headers.authorization || '');
  if (h.toLowerCase().indexOf('bearer ') === 0) return h.slice(7).trim();
  return '';
}
function sha256(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
// a recovery code a player writes down: 3 groups of 4, no characters that get misread
function newRecoveryCode() {
  const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const b = crypto.randomBytes(12);
  let out = '';
  for (let i = 0; i < 12; i++) { out += A[b[i] % A.length]; if (i === 3 || i === 7) out += '-'; }
  return out;
}
// recovery attempts: five tries per email and address every fifteen minutes
const RECOVER_HITS = new Map();
function recoverAllowed(key) {
  const now = Date.now();
  const h = RECOVER_HITS.get(key);
  if (!h || now - h.ts > 15 * 60 * 1000) { RECOVER_HITS.set(key, { n: 1, ts: now }); return true; }
  if (h.n >= 5) return false;
  h.n++; return true;
}
const SESSION_COOKIE = 'fg_session';
function cookieOf(req) {
  const raw = String(req.headers.cookie || '');
  const parts = raw.split(';');
  for (let i = 0; i < parts.length; i++) {
    const kv = parts[i].trim().split('=');
    if (kv[0] === SESSION_COOKIE) return decodeURIComponent(kv.slice(1).join('='));
  }
  return '';
}
function setSessionCookie(res, tok, maxAgeSec) {
  res.setHeader('Set-Cookie', SESSION_COOKIE + '=' + encodeURIComponent(tok) + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + (maxAgeSec || 7776000));
}
function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', SESSION_COOKIE + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0');
}
// Origin check for anything that changes state: same host only
function sameOrigin(req) {
  const o = String(req.headers.origin || '');
  if (!o) return true;                       // same-origin fetches from older browsers may omit it
  try { return new URL(o).host === String(req.headers.host || ''); } catch (e) { return false; }
}
async function newSession(pool, userId, device) {
  const tok = crypto.randomBytes(32).toString('hex');
  await pool.query('insert into sessions (token_hash, user_id, expires_at, device) values ($1,$2, now() + interval \'90 days\', $3)', [sha256(tok), userId, String(device || '').slice(0, 40)]);
  return tok;
}
async function userFromToken(pool, tok) {
  if (!tok) return null;
  const r = await pool.query('select u.* from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now()', [sha256(tok)]);
  return r.rows[0] || null;
}

// ---- tokens: earned by playing, spent on gifts. One ledger row per movement.
const TOKEN_RULES = { finish: 5, win: 15 };
// xp is a record of play. It is never bought and never turns into tokens.
// xp is earned by winning and by nothing else: a win is 40, a loss is 0
const XP_RULES = { win: 40, finish: 0, newOpponent: 0 };
// one economy per game: the bets that game offers and what a win is worth in it.
// quick games offer 5, mid-length games 5 and 20, the two long grind games only 20,
// and the co-op room carries no bet at all. xp follows how long a game runs.
const ECONOMY = {
  nhie: { bets: [5], xp: 15 },
  tod: { bets: [5], xp: 15 },
  xo: { bets: [5], xp: 15 },
  ihj: { bets: [5, 20], xp: 20 },
  hang: { bets: [5, 20], xp: 25 },
  c4: { bets: [5, 20], xp: 25 },
  odd: { bets: [5, 20], xp: 30 },
  cc: { bets: [5, 20], xp: 35 },
  ccp: { bets: [5, 20], xp: 40 },
  bb: { bets: [5, 20], xp: 40 },
  sl: { bets: [20], xp: 45 },
  ludo: { bets: [20], xp: 50 },
  prop: { bets: [20], xp: 50 },
  escape: { bets: [], xp: 60 }
};
function economyFor(game) {
  var g = String(game || '').toLowerCase();
  return ECONOMY[g] || ECONOMY.nhie;
}

// ---- the events: real rules with a real start and a real end, in the user's own time.
// Both of them are the same weekend window: Saturday 00:00 to Sunday 23:59 Asia/Beirut.
// Nothing stacks: the best multiplier a game can have is the highest one running for it.
const EV_TZ = 'Asia/Beirut';
function tzOffsetMs(tz, date) {
  const p = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(date).reduce(function (a, x) { a[x.type] = x.value; return a; }, {});
  const asUTC = Date.UTC(+p.year, +p.month - 1, +p.day, (+p.hour) % 24, +p.minute, +p.second);
  return asUTC - date.getTime();
}
function zonedToUtc(tz, y, m, d, h, mi) {
  let utc = Date.UTC(y, m - 1, d, h, mi, 0);
  for (let i = 0; i < 3; i++) {
    const off = tzOffsetMs(tz, new Date(utc));
    const next = Date.UTC(y, m - 1, d, h, mi, 0) - off;
    if (next === utc) break;
    utc = next;
  }
  return utc;
}
function localDate(tz, now) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date(now)).reduce(function (a, x) { a[x.type] = x.value; return a; }, {});
  return { y: +p.year, m: +p.month, d: +p.day };
}
// the weekend window that contains (or most recently started before) this moment
function weekendWindow(now) {
  const t = localDate(EV_TZ, now);
  const wd = new Date(Date.UTC(t.y, t.m - 1, t.d)).getUTCDay(); // 0 Sunday .. 6 Saturday
  const back = (wd + 1) % 7;
  const sat = new Date(Date.UTC(t.y, t.m - 1, t.d - back));
  const sy = sat.getUTCFullYear(), sm = sat.getUTCMonth() + 1, sd = sat.getUTCDate();
  const start = zonedToUtc(EV_TZ, sy, sm, sd, 0, 0);
  const mon = new Date(Date.UTC(sy, sm - 1, sd + 2));
  const end = zonedToUtc(EV_TZ, mon.getUTCFullYear(), mon.getUTCMonth() + 1, mon.getUTCDate(), 0, 0) - 1;
  return { start: start, end: end };
}
function activeEvents(now) {
  const t = now || Date.now();
  const w = weekendWindow(t);
  const out = [];
  if (t >= w.start && t <= w.end) {
    out.push({ id: 'double-xp', title: 'Double XP weekend', line: 'Every win pays twice the XP until Sunday night.', starts: w.start, ends: w.end, games: 'all', mult: 2 });
    out.push({ id: 'lastcard-xp', title: 'Last Card weekend', line: 'Last Card and Last Card Plus pay double XP while it runs.', starts: w.start, ends: w.end, games: ['cc', 'ccp'], mult: 2 });
  }
  return out;
}
function xpMultiplier(game, now) {
  const g = String(game || '').toLowerCase();
  let m = 1;
  activeEvents(now).forEach(function (e) {
    if (e.games === 'all' || (Array.isArray(e.games) && e.games.indexOf(g) > -1)) m = Math.max(m, e.mult);
  });
  return m;
}
// level 1 at 100, level 2 at 250, level 3 at 450, then each step needs 50 more than the last
const XP_LEVELS = (function () {
  var t = [100, 250, 450], step = 200;
  while (t.length < 60) { step += 50; t.push(t[t.length - 1] + step); }
  return t;
})();
function levelFor(xp) { var n = 0; for (var i = 0; i < XP_LEVELS.length; i++) if (xp >= XP_LEVELS[i]) n = i + 1; return n; }
function xpProgress(xp) {
  var lv = levelFor(xp);
  var from = lv === 0 ? 0 : XP_LEVELS[lv - 1];
  var to = XP_LEVELS[lv];
  return { level: lv, xp: xp, from: from, to: to, pct: Math.max(0, Math.min(100, Math.round(((xp - from) / (to - from)) * 100))) };
}
const GIFT_PRICES = { manoushe: 20, knefeh: 25, tabbouleh: 30, cedar: 40, raouche: 50, baalbek: 60, taxi: 80, sticker: 100 };
async function creditUser(pool, userId, delta, reason, game, ref) {
  if (!userId || !delta) return null;
  const c = await pool.connect();
  try {
    await c.query('begin');
    const u = delta > 0
      ? await c.query('update users set tokens = tokens + $1 where id = $2 returning tokens', [delta, userId])
      : await c.query('update users set tokens = tokens + $1 where id = $2 and tokens + $1 >= 0 returning tokens', [delta, userId]);
    if (!u.rows.length) { await c.query('rollback'); return { short: true }; }
    await c.query('insert into token_ledger (user_id, delta, reason, game, ref) values ($1,$2,$3,$4,$5)', [userId, delta, reason, game || null, ref || null]);
    await c.query('commit');
    return { tokens: u.rows[0].tokens };
  } catch (e) {
    try { await c.query('rollback'); } catch (e2) {}
    console.log('tokens: could not move ' + delta + ' for ' + reason + ' - ' + String(e.message || e).slice(0, 160));
    return null;
  } finally { c.release(); }
}
// a finished game pays the bet to the winner and takes the same bet from everyone else
function payGame(room, winnerId, game, code) {
  const pool = dbPool();
  if (!pool) return;
  const stake = (Number(room.stake) === 20) ? 20 : (Number(room.stake) === 5 ? 5 : 0);
  // a win is worth xp whether or not there is a bet on the table; a loss is worth none,
  // so a friendly room still levels the player who wins it
  const champ = (room.players || []).find(function (p) { return p && p.id === winnerId && p.userId; });
  if (champ) {
    const others = (room.players || []).filter(function (p) { return p && p.userId && p.userId !== champ.userId; }).map(function (p) { return p.userId; });
    const mult = xpMultiplier(room.game, Date.now());
    awardXp(pool, champ.userId, true, others, game, code, economyFor(room.game).xp * mult).catch(function () {});
  }
  if (!stake) return;
  const seen = [];
  (room.players || []).forEach(function (pl) {
    if (!pl || !pl.userId || seen.indexOf(pl.userId) > -1) return;
    seen.push(pl.userId);
    const won = pl.id === winnerId;
    if (won) { creditUser(pool, pl.userId, stake, 'win', game, code).catch(function () {}); return; }
    // a loss never takes the wallet below zero: it takes the bet, or what is left
    pool.query('select tokens from users where id = $1', [pl.userId]).then(function (r) {
      const have = r.rows.length ? Math.max(0, Number(r.rows[0].tokens) || 0) : 0;
      const take = Math.min(stake, have);
      if (take > 0) return creditUser(pool, pl.userId, -take, 'loss', game, code);
      return null;
    }).catch(function () {});
  });
}
// xp lands next to the tokens, in its own ledger: finish, win, and a first meeting with an opponent
async function awardXp(pool, userId, won, opponents, game, code, amount) {
  const c = await pool.connect();
  try {
    await c.query('begin');
    let total = 0;
    const give = async (delta, reason) => {
      const r = await c.query('insert into xp_ledger (user_id, delta, reason, game, ref) values ($1,$2,$3,$4,$5) on conflict (user_id, ref, reason) do nothing returning delta', [userId, delta, reason, game || null, code || null]);
      if (r.rows.length) total += delta;
    };
    // losing earns nothing: no xp row is written for anyone but the winner
    if (!won) { await c.query('commit'); return; }
    await give(Number(amount) > 0 ? Number(amount) : XP_RULES.win, 'win');
    for (const o of opponents) {
      const n = await c.query('insert into played_pairs (user_id, opponent_id, first_ref) values ($1,$2,$3) on conflict do nothing returning user_id', [userId, o, code || null]);
      if (n.rows.length) { /* a first meeting is recorded, and carries no xp of its own */ }
    }
    if (total > 0) await c.query('update users set xp = xp + $1 where id = $2', [total, userId]);
    await c.query('commit');
  } catch (e) {
    try { await c.query('rollback'); } catch (e2) {}
    console.log('xp: could not award for ' + code + ' - ' + String(e.message || e).slice(0, 160));
  } finally { c.release(); }
}
// the seat remembers which account sat in it, so a finished game knows who to pay
function bindSeat(req, player) {
  try {
    const pool = dbPool();
    if (!pool || !player) return;
    userFromToken(pool, (cookieOf(req) || tokenFrom(req))).then(function (u) { if (u) player.userId = u.id; }).catch(function () {});
  } catch (e) {}
}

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
// switch the room to another game, keeping the code and the players
function propResetGame(room, game) {
  room.game = game;
  room.mature = game === 'tod' ? !!room.mature : false;
  room.started = false;
  room.startedAt = 0;
  room.advanceAt = 0;
  room.index = 0;
  room.current = null;
  room.turnId = null;
  room.answeredCards = 0;
  room.skippedCards = 0;
  room.esc = null; room.xo = null; room.hang = null; room.odd = null; room.cc = null;
  room.ludo = null; room.sl = null; room.c4 = null; room.prop = null; room.watch = null;
  room.ihj = null;
  room.piles = null; room.deck = []; room.decks = [];
  room.players.forEach(function (p) { p.answer = null; p.have = 0; p.not = 0; p.truths = 0; p.dares = 0; });
  if (game === 'watch') { room.watch = watchInit(); }
  else if (game === 'escape') { room.esc = escInit(); }
  else if (game === 'c4') { room.c4 = c4Init(); }
  else if (game === 'prop') { room.prop = propInit(); }
  else if (game === 'sl') { room.sl = slInit(); }
  else if (game === 'ludo') { room.ludo = ludoInit(); }
  else if (game === 'cc') { room.cc = ccInit(); }
  else if (game === 'odd') { room.odd = oddInit(); }
  else if (game === 'xo') { room.xo = xoInit(); }
  else if (game === 'hang') { room.hang = hangInit(); }
  else if (game === 'ihj') { room.ihj = ihjInit(); }
  else if (game === 'tod') { const src = room.mature ? TOD18 : TOD; room.piles = { truth: shuffle((src.truths || []).slice()), dare: shuffle((src.dares || []).slice()) }; }
  else { room.decks = ['cat:' + (room.category || 'popular')]; room.deck = buildDeck(room.decks); }
  return room;
}
function newRoom(code, hostId) {
  return { code: code, host: hostId, name: 'Room', public: false, started: false, createdAt: Date.now(), game: 'nhie', mature: false, category: 'popular', xo: null, hang: null, piles: null, turnId: null, current: null, esc: null, deck: buildDeck(CATEGORIES.popular.decks), decks: DECKS.slice(), custom: [], index: 0, players: [], clients: new Set(), advanceAt: 0, chat: [], mode: 'points', watch: null, answeredCards: 0, skippedCards: 0, stats: {} };
}
function insertCustom(room, text, by, byId) {
  const card = { text: text, tier: 'yours', by: by };
  room.custom.push({ text: text, by: by, byId: byId || null });
  room.deck.push(card);
  return card;
}
// a question someone adds while a card is on the table is the next card, not the last one
function insertCustomNext(room, text, by, byId) {
  const card = { text: text, tier: 'yours', by: by };
  room.custom.push({ text: text, by: by, byId: byId || null });
  const at = Math.min(Math.max(0, (Number(room.index) || 0) + 1), room.deck.length);
  room.deck.splice(at, 0, card);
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
function publicState(room, forPid) {
  const started = !!room.started;
  const isTod = room.game === 'tod';
  const cur = isTod ? (room.current || null) : null;
  const card = started ? (isTod ? (cur ? { text: cur.text, tier: cur.kind, by: cur.by } : null) : (room.deck[room.index] || null)) : null;
  return {
    code: room.code,
    host: room.host,
    name: room.name || 'Room',
    lang: room.lang || 'en',
    stake: (Number(room.stake) === 20) ? 20 : (Number(room.stake) === 5 ? 5 : 0),
    react: room.react || null,
    public: !!room.public,
    locked: !room.public,
    game: room.game || 'nhie',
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
    pendingCustom: (room.pendingCustom || []).slice(0, 8).map(function (x) { return { id: x.id, text: x.text, by: x.by, byId: x.byId, kind: x.kind }; }),
    dare: room.game === 'tod' && room.current && room.current.kind === 'dare' ? (function () {
      const votes = room.dareVotes || {};
      const ids = Object.keys(votes);
      const done = ids.filter(function (k) { return votes[k] === 'done'; }).length;
      const chick = ids.filter(function (k) { return votes[k] === 'chickened'; }).length;
      const needed = Math.max(0, room.players.filter(function (p) { return p.connected; }).length - 1);
      let verdict = ids.length >= Math.max(1, needed) ? (chick > done ? 'chickened' : 'done') : null;
      if (!verdict && room.dareAt && Date.now() > room.dareAt) verdict = 'chickened';
      if (verdict && !room.dareCounted) {
        room.dareCounted = true;
        const who = room.current && room.current.byId ? room.players.filter(function (p) { return p.id === room.current.byId; })[0] : null;
        if (who) {
          if (verdict === 'done') { who.dares = (who.dares || 0) + 1; who.tdScore = (who.tdScore || 0) + 2; }
          else { who.chicks = (who.chicks || 0) + 1; who.tdScore = (who.tdScore || 0) - 1; }
        }
      }
      return {
        endsAt: room.dareAt || 0,
        votesIn: ids.length,
        needed: needed,
        done: done, chickened: chick,
        myVote: forPid ? (votes[forPid] || null) : null,
        verdict: verdict,
        byId: room.current ? (room.current.byId || null) : null,
        byName: room.current && room.current.byId ? (room.players.filter(function (p) { return p.id === room.current.byId; })[0] || {}).name || '' : '',
        score: verdict ? (verdict === 'done' ? 2 : -1) : 0
      };
    })() : null,
    players: room.players.map(function (p) {
      return { id: p.id, name: p.name, avatar: p.avatar, photo: p.photo || null, answer: p.answer, score: p.score, bot: !!p.bot, botName: p.botName || '', botFace: p.botFace || '', seatColour: p.seatColour || '', nameColour: p.nameColour || '', tableSkin: p.tableSkin || '', have: p.have || 0, not: p.not || 0, truths: p.truths || 0, dares: p.dares || 0, chicks: p.chicks || 0, td: p.tdScore || 0, connected: p.connected, inCall: !!p.inCall, cam: !!p.cam };
    }),
    done: room.game === 'nhie' && started && room.index >= room.deck.length,
    escape: room.game === 'escape' ? escState(room, forPid) : null,
    xo: room.game === 'xo' ? xoState(room, forPid) : null,
    hang: room.game === 'hang' ? hangState(room, forPid) : null,
    odd: room.game === 'odd' ? oddState(room, forPid) : null,
    cc: room.game === 'cc' ? ccState(room, forPid) : null,
    ludo: room.game === 'ludo' ? ludoState(room, forPid) : null,
    sl: room.game === 'sl' ? slState(room, forPid) : null,
    c4: room.game === 'c4' ? c4State(room, forPid) : null,
    prop: room.game === 'prop' ? propState(room, forPid) : null,
    bb: room.game === 'bb' ? bbState(room, forPid) : null,
    ihj: room.game === 'ihj' ? ihjState(room, forPid) : null,
    watch: room.game === 'watch' ? watchState(room) : null,
    rules: (room.game === 'watch' && room.rules && room.rules.length) ? room.rules.slice() : null,
    rulesAgreed: (function () {
      if (!(room.game === 'watch' && room.rules && room.rules.length)) return true;
      const me2 = room.players.find(function (x) { return x.id === forPid; });
      if (me2 && me2.id === room.host) return true; // the person who opened the room already agreed to it
      return !!(me2 && me2.agreedRules === (room.rulesVersion || 1));
    })(),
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
    nhie: (function () {
      const on = room.players.filter(function (p) { return p.connected; });
      const all = on.length >= 2 && on.every(function (p) { return p.answer; });
      const have = on.filter(function (p) { return p.answer === 'have'; }).length;
      const me = room.players.filter(function (p) { return p.id === forPid; })[0] || null;
      if (all && !room.nhieScored) {
        room.nhieScored = true;
        room.nhieResult = { have: have, hits: [] };
        on.forEach(function (p) {
          if (p.guess !== undefined && p.guess === have) { p.score = (p.score || 0) + 1; room.nhieResult.hits.push(p.name); }
        });
      }
      if (!all) { room.nhieScored = false; room.nhieResult = null; }
      return {
        guess: me ? (me.guess === undefined ? null : me.guess) : null,
        guessed: on.filter(function (p) { return p.guess !== undefined; }).length,
        onCount: on.length,
        all: all,
        result: all ? room.nhieResult : null
      };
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
  if (room.started) { if (room.game === 'cc') ccSeatLate(room); return; }
  if (room.game === 'watch' || room.game === 'xo' || room.game === 'hang' || room.game === 'odd' || room.game === 'cc' || room.game === 'ludo' || room.game === 'sl' || room.game === 'c4' || room.game === 'prop' || room.game === 'bb' || room.game === 'ihj') {
    const on = room.players.filter(function (p) { return p.connected; }).length;
    if (on >= 2) { room.started = true; room.startedAt = Date.now(); if (room.game === 'hang') hangSetup(room); if (room.game === 'odd' && !oddRoom(room).oddId) oddDeal(room); if (room.game === 'cc' && !ccRoom(room).order.length) ccStart(room); if (room.game === 'ludo') { ludoSeats(room); ludoQuickSetup(room); } if (room.game === 'sl') slSeats(room); if (room.game === 'c4') c4Seats(room); if (room.game === 'prop') propSeats(room); if (room.game === 'bb') { bbSeats(room); bbStart(room); } }
    return;
  }
  const on = room.players.filter(function (p) { return p.connected; }).length;
  if (on >= 2) {
    room.started = true;
    room.startedAt = Date.now();
    if (room.game === 'escape') { escRoom(room).startedAt = 0; }
  }
}
var BROADCAST_T = null, BROADCAST_Q = new Set();
function broadcast(room) {
  if (!room) return;
  BROADCAST_Q.add(room);
  if (BROADCAST_T) return;
  BROADCAST_T = setTimeout(function () {
    BROADCAST_T = null;
    const list = Array.from(BROADCAST_Q);
    BROADCAST_Q.clear();
    list.forEach(function (r) { broadcastNow(r); });
  }, 0);
}
function broadcastNow(room) {
  maybeStart(room);
  room.lastActive = Date.now();
  saveRooms();
  // each phone gets its own view: the other side's clues and word never leave the server,
  // and a player's own guess, cash, vote and turn flags stay attached to them
  room.clients.forEach(function (res) {
    try { res.write('data: ' + JSON.stringify(publicState(room, res.pid)) + '\n\n'); } catch (e) {}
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
// the faces are the site's own drawn characters now; the old emoji are still accepted so
// an account made before the change keeps the face it chose
const AV_SPRITES = ['w1','w3','wp','wf','wr','m1','m3','mc','mb','mo'];
const AV_EMOJI = ['🦊','🐱','🐶','🐼','🐸','🐵','🦁','🦄','🐙','🦖','🤖','👻','👽','🦉','🐻','🐧','🐨','🐯'];
function cleanAvatar(v) {
  const s = String(v || '');
  if (AV_SPRITES.indexOf(s) > -1) return s;
  if (AV_EMOJI.indexOf(s) > -1) return s;
  return AV_SPRITES[Math.floor(Math.random() * AV_SPRITES.length)];
}

// drop rooms nobody has touched for 12h
setInterval(function () {
  const cutoff = Date.now() - 12 * 60 * 60 * 1000;
  let changed = false;
  rooms.forEach(function (r, code) {
    if (!r.clients.size && (r.lastActive || 0) < cutoff) { r.oddCustom = []; r.custom = []; noteComp(r); rooms.delete(code); changed = true; }
  });
  if (changed) saveRooms();
}, 60 * 60 * 1000);


// ---- blast: 8x8 block puzzle, 1v1 attack -------------------------------
const BB_N = 8;
const BB_SECONDS = 180;
const BB_MULT = [0, 1, 1.25, 1.5, 1.75, 2, 2.25];
const BB_ATTACK = [0, 1, 4, 7, 11];
const BB_MAX_PENDING = 18;
const BB_MAX_DELIVER = 8;
const BB_ATTACK_CAP = 12;

function bbShape(rows) {
  const cells = [];
  rows.forEach(function (line, r) { for (let c = 0; c < line.length; c++) if (line[c] === '#') cells.push([r, c]); });
  return cells;
}
const BB_FAMILIES = [
  { id: 'single', cells: 1, w: 2, shapes: [bbShape(['#'])] },
  { id: 'domino', cells: 2, w: 6, shapes: [bbShape(['##']), bbShape(['#', '#'])] },
  { id: 'i3', cells: 3, w: 10, shapes: [bbShape(['###']), bbShape(['#', '#', '#'])] },
  { id: 'corner', cells: 3, w: 12, shapes: [bbShape(['##', '#.']), bbShape(['##', '.#']), bbShape(['.#', '##']), bbShape(['#.', '##'])] },
  { id: 'i4', cells: 4, w: 8, shapes: [bbShape(['####']), bbShape(['#', '#', '#', '#'])] },
  { id: 'sq2', cells: 4, w: 12, shapes: [bbShape(['##', '##'])] },
  { id: 'lj', cells: 4, w: 16, shapes: [bbShape(['#.', '#.', '##']), bbShape(['.#', '.#', '##']), bbShape(['###', '#..']), bbShape(['###', '..#']), bbShape(['##', '#.', '#.']), bbShape(['##', '.#', '.#']), bbShape(['#..', '###']), bbShape(['..#', '###'])] },
  { id: 't', cells: 4, w: 8, shapes: [bbShape(['###', '.#.']), bbShape(['.#.', '###']), bbShape(['#.', '##', '#.']), bbShape(['.#', '##', '.#'])] },
  { id: 'sz', cells: 4, w: 8, shapes: [bbShape(['##.', '.##']), bbShape(['.##', '##.']), bbShape(['#.', '##', '.#']), bbShape(['.#', '##', '#.'])] },
  { id: 'i5', cells: 5, w: 4, shapes: [bbShape(['#####']), bbShape(['#', '#', '#', '#', '#'])] },
  { id: 'corner3', cells: 5, w: 5, shapes: [bbShape(['###', '#..', '#..']), bbShape(['###', '..#', '..#']), bbShape(['#..', '#..', '###']), bbShape(['..#', '..#', '###'])] },
  { id: 'r23', cells: 6, w: 7, shapes: [bbShape(['###', '###']), bbShape(['##', '##', '##'])] },
  { id: 'sq3', cells: 9, w: 2, shapes: [bbShape(['###', '###', '###'])] }
];
BB_FAMILIES.forEach(function (f, i) { f.col = (i % 6) + 1; });
const BB_TOTAL_W = BB_FAMILIES.reduce(function (a, f) { return a + f.w; }, 0);

function bbRand(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function bbPiece(fam, rnd) {
  const shape = fam.shapes[Math.floor(rnd() * fam.shapes.length)] || fam.shapes[0];
  let h = 0, w = 0;
  shape.forEach(function (c) { if (c[0] + 1 > h) h = c[0] + 1; if (c[1] + 1 > w) w = c[1] + 1; });
  return { fam: fam.id, cells: shape, w: w, h: h, col: (fam.col || 1) };
}
function bbSet(seed, setIndex) {
  const rnd = bbRand(seed + setIndex * 7919 + 13);
  function pick() {
    let x = rnd() * BB_TOTAL_W;
    for (let i = 0; i < BB_FAMILIES.length; i++) { x -= BB_FAMILIES[i].w; if (x <= 0) return BB_FAMILIES[i]; }
    return BB_FAMILIES[0];
  }
  for (let attempt = 0; attempt < 80; attempt++) {
    const fams = [], pieces = [];
    for (let i = 0; i < 3; i++) { const f = pick(); fams.push(f); pieces.push(bbPiece(f, rnd)); }
    const small = fams.filter(function (f) { return f.cells <= 3; }).length;
    const big = fams.filter(function (f) { return f.cells >= 5; }).length;
    const counts = {};
    fams.forEach(function (f) { counts[f.id] = (counts[f.id] || 0) + 1; });
    const dup = Object.keys(counts).some(function (k) { return counts[k] > 2; });
    const hasSq3 = setIndex < 4 && fams.some(function (f) { return f.id === 'sq3'; });
    if (small < 1 || big > 1 || dup || hasSq3) continue;
    return pieces;
  }
  return [bbPiece(BB_FAMILIES[1], rnd), bbPiece(BB_FAMILIES[2], rnd), bbPiece(BB_FAMILIES[6], rnd)];
}
function bbNewPlayer() {
  return { board: new Array(BB_N * BB_N).fill(0), setIndex: 0, pieces: bbSet(0, 0), used: [false, false, false], score: 0, streak: 0, dry: 0, pending: 0, sent: 0, lines: 0, revive: true, out: false, last: null, setAt: 0 };
}
function bbInit() { return { seed: Math.floor(Math.random() * 1e9), endsAt: 0, over: false, winner: null, state: {} }; }
function bbRoom(room) { if (!room.bb) room.bb = bbInit(); return room.bb; }
function bbSeats(room) {
  const g = bbRoom(room);
  const ids = room.players.map(function (p) { return p.id; });
  ids.forEach(function (id) {
    if (!g.state[id]) { const p = bbNewPlayer(); p.pieces = bbSet(g.seed, 0); g.state[id] = p; }
  });
  Object.keys(g.state).forEach(function (id) { if (ids.indexOf(id) === -1) delete g.state[id]; });
  return g.state;
}
function bbStart(room) {
  const g = bbRoom(room);
  if (g.startedAt) return;
  g.startedAt = Date.now();
  g.seed = g.seed || Math.floor(Math.random() * 1e9);
  g.endsAt = 0;
  const st = bbSeats(room);
  Object.keys(st).forEach(function (id) { st[id].pieces = bbSet(g.seed, 0); st[id].setAt = Date.now(); });
}
function bbCanPlace(board, piece, r, c) {
  if (r < 0 || c < 0) return false;
  for (let i = 0; i < piece.cells.length; i++) {
    const rr = r + piece.cells[i][0], cc = c + piece.cells[i][1];
    if (rr < 0 || cc < 0 || rr >= BB_N || cc >= BB_N) return false;
    if (board[rr * BB_N + cc]) return false;
  }
  return true;
}
function bbAnyFit(board, piece) {
  for (let r = 0; r <= BB_N - piece.h; r++) for (let c = 0; c <= BB_N - piece.w; c++) if (bbCanPlace(board, piece, r, c)) return true;
  return false;
}
function bbClearLines(board) {
  const rows = [], cols = [];
  for (let r = 0; r < BB_N; r++) { let full = true; for (let c = 0; c < BB_N; c++) if (!board[r * BB_N + c]) { full = false; break; } if (full) rows.push(r); }
  for (let c = 0; c < BB_N; c++) { let full = true; for (let r = 0; r < BB_N; r++) if (!board[r * BB_N + c]) { full = false; break; } if (full) cols.push(c); }
  rows.forEach(function (r) { for (let c = 0; c < BB_N; c++) board[r * BB_N + c] = 0; });
  cols.forEach(function (c) { for (let r = 0; r < BB_N; r++) board[r * BB_N + c] = 0; });
  return { rows: rows, cols: cols, n: rows.length + cols.length };
}
function bbDropJunk(p, n, rnd) {
  if (n <= 0) return 0;
  let placed = 0;
  const rowCount = {}, colCount = {};
  function cellFree(idx) {
    const r = Math.floor(idx / BB_N), c = idx % BB_N;
    if (p.board[idx]) return false;
    if ((rowCount[r] || 0) >= 2 || (colCount[c] || 0) >= 2) return false;
    let rowFull = true, colFull = true;
    for (let cc = 0; cc < BB_N; cc++) { if (cc === c) continue; if (!p.board[r * BB_N + cc]) { rowFull = false; break; } }
    for (let rr = 0; rr < BB_N; rr++) { if (rr === r) continue; if (!p.board[rr * BB_N + c]) { colFull = false; break; } }
    if (rowFull || colFull) return false;
    return true;
  }
  function put(idx) {
    p.board[idx] = 9;
    const r = Math.floor(idx / BB_N), c = idx % BB_N;
    rowCount[r] = (rowCount[r] || 0) + 1;
    colCount[c] = (colCount[c] || 0) + 1;
    placed++;
  }
  if (n >= 6) {
    const spots2 = [];
    for (let r = 0; r <= BB_N - 2; r++) for (let c = 0; c <= BB_N - 2; c++) {
      const q = [r * BB_N + c, r * BB_N + c + 1, (r + 1) * BB_N + c, (r + 1) * BB_N + c + 1];
      if (q.every(function (i) { return !p.board[i]; })) spots2.push(q);
    }
    if (spots2.length) {
      const q = spots2[Math.floor(rnd() * spots2.length)];
      q.forEach(function (i) { if (placed < n) put(i); });
    }
  }
  const spots = [];
  for (let i = 0; i < p.board.length; i++) if (!p.board[i]) spots.push(i);
  for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = spots[i]; spots[i] = spots[j]; spots[j] = t; }
  for (let k = 0; k < spots.length && placed < n; k++) {
    const idx = spots[k];
    if (!cellFree(idx)) continue;
    put(idx);
  }
  return placed;
}
// the rescue clears the three fullest rows, scores nothing and kills the combo
function bbRevive(p) {
  const rows = [];
  for (let r = 0; r < BB_N; r++) {
    let n = 0;
    for (let c = 0; c < BB_N; c++) if (p.board[r * BB_N + c]) n++;
    rows.push([n, r]);
  }
  rows.sort(function (a, b) { return b[0] - a[0]; });
  for (let k = 0; k < 3; k++) {
    const r = rows[k][1];
    for (let c = 0; c < BB_N; c++) p.board[r * BB_N + c] = 0;
  }
}
function bbOther(room, pid) {
  const g = bbRoom(room);
  return Object.keys(g.state).filter(function (k) { return k !== pid; }).map(function (k) { return { pid: k, p: g.state[k] }; })[0] || null;
}
function bbFinish(room, winnerPid) {
  const g = bbRoom(room);
  if (g.over) return;
  g.over = true;
  g.winner = winnerPid || null;
  g.endsAt = g.endsAt || Date.now();
  broadcast(room);
}
function bbFinishTime(room) {
  const g = bbRoom(room);
  if (g.over) return;
  const ids = Object.keys(g.state);
  if (!ids.length) return;
  const a = g.state[ids[0]], b = g.state[ids[1]];
  let win = ids[0];
  if (b) {
    if (b.score > a.score) win = ids[1];
    else if (b.score === a.score) {
      if (b.sent > a.sent) win = ids[1];
      else if (b.sent === a.sent) win = null;
    }
  }
  bbFinish(room, win);
}
// a player is stuck when none of the pieces they still hold can go anywhere
function bbUnusedFit(p) {
  for (let i = 0; i < 3; i++) if (!p.used[i] && p.pieces[i] && bbAnyFit(p.board, p.pieces[i])) return true;
  return false;
}
function bbRefill(room, p) {
  const g = bbRoom(room);
  const rnd = bbRand(g.seed + p.setIndex * 131 + 7777);
  const junkIn = bbDropJunk(p, Math.min(BB_MAX_DELIVER, p.pending), rnd);
  p.pending -= junkIn;
  p.setIndex += 1;
  p.pieces = bbSet(g.seed, p.setIndex);
  p.used = [false, false, false];
  p.setAt = Date.now();
  return junkIn;
}
function bbPlace(room, pid, pieceIdx, r, c) {
  const g = bbRoom(room);
  const st = bbSeats(room);
  const p = st[pid];
  if (!p) return { error: 'not in room' };
  if (g.over) return { error: 'the match is over' };
  if (p.out) return { error: 'you are out' };
  if (!(pieceIdx >= 0 && pieceIdx < 3)) return { error: 'no such piece' };
  if (p.used[pieceIdx]) return { error: 'that piece is already placed' };
  const piece = p.pieces[pieceIdx];
  if (!piece) return { error: 'no such piece' };
  if (!bbCanPlace(p.board, piece, r, c)) return { error: 'it does not fit there' };
  piece.cells.forEach(function (cell) { p.board[(r + cell[0]) * BB_N + (c + cell[1])] = piece.col || 1; });
  p.used[pieceIdx] = true;
  let gained = piece.cells.length;
  const cleared = bbClearLines(p.board);
  let attack = 0, comboNow = 0;
  if (cleared.n > 0) {
    // 10 x L x L per clear, then the combo multiplies it: 1, 2, 3 ... up to 8
    p.streak += 1;
    p.dry = 0;
    comboNow = Math.min(8, p.streak);
    const linePts = 10 * cleared.n * cleared.n;
    gained += linePts * comboNow;
    p.lines += cleared.n;
    if (p.board.every(function (v) { return !v; })) gained += 300;
    let cells = BB_ATTACK[Math.min(cleared.n, 4)];
    cells += Math.min(3, Math.max(0, p.streak - 1));
    cells = Math.min(BB_ATTACK_CAP, cells);
    const cancel = Math.min(cells, p.pending);
    p.pending -= cancel;
    cells -= cancel;
    const opp = bbOther(room, pid);
    if (cells > 0 && opp) {
      opp.p.pending = Math.min(BB_MAX_PENDING, opp.p.pending + cells);
      p.sent += cells;
      attack = cells;
    }
  } else {
    p.dry += 1;
    if (p.dry >= 3) { p.streak = 0; p.dry = 0; }
  }
  p.score += gained;
  let dealt = false, junkIn = 0, revived = false, outNow = false;
  // a new set arrives when all three are placed, and also when the pieces left
  // in hand cannot go anywhere at all: that is the deadlock, and it is dealt with
  // right here instead of leaving the player with a board and nothing to do
  if (p.used.every(Boolean) || !bbUnusedFit(p)) {
    if (p.used.every(Boolean)) junkIn = bbRefill(room, p);
    if (!bbUnusedFit(p)) {
      // nothing left in hand fits: that is the jam. one rescue, then it is over.
      if (p.revive) {
        p.revive = false;
        bbRevive(p);
        p.streak = 0;
        p.dry = 0;
        revived = true;
        if (p.used.every(Boolean) || !bbUnusedFit(p)) { if (p.used.every(Boolean)) junkIn += bbRefill(room, p); }
      }
      if (!bbUnusedFit(p)) { p.out = true; outNow = true; }
    }
    dealt = true;
  }
  p.last = { gained: gained, lines: cleared.n, attack: attack, junkIn: junkIn, streak: p.streak, revived: revived };
  if (outNow) {
    const opp = bbOther(room, pid);
    if (opp && opp.p.out) bbFinishTime(room);
    else bbFinish(room, opp ? opp.pid : null);
  } else {
    broadcast(room);
  }
  return { ok: true, gained: gained, lines: cleared.n, attack: attack, junkIn: junkIn, streak: p.streak, revived: revived, dealt: dealt, out: outNow };
}
function bbAutoPlace(room, pid) {
  const g = bbRoom(room);
  const st = bbSeats(room);
  const p = st[pid];
  if (!p || g.over || p.out) return false;
  let did = false;
  for (let k = 0; k < 3; k++) {
    const idx = p.used.findIndex(function (u) { return !u; });
    if (idx < 0) break;
    const piece = p.pieces[idx];
    if (!piece) break;
    const spots = [];
    for (let r = 0; r <= BB_N - piece.h; r++) for (let c = 0; c <= BB_N - piece.w; c++) if (bbCanPlace(p.board, piece, r, c)) spots.push([r, c]);
    if (!spots.length) break;
    const pick = spots[Math.floor(Math.random() * spots.length)];
    bbPlace(room, pid, idx, pick[0], pick[1]);
    did = true;
  }
  return did;
}
setInterval(function () {
  rooms.forEach(function (room) {
    if (room.game !== 'bb' || !room.started) return;
    const g = room.bb;
    if (!g || g.over) return;
    const st = g.state || {};
    Object.keys(st).forEach(function (pid) {
      const p = st[pid];
      if (!p || p.out || !p.setAt) return;
      if (p.used.every(Boolean)) return;
      if (Date.now() - p.setAt > 20000) bbAutoPlace(room, pid);
    });
  });
}, 2500);

function bbState(room, pid) {
  const g = bbRoom(room);
  const st = bbSeats(room);
  const nameOf = function (id) { const pl = room.players.filter(function (x) { return x.id === id; })[0]; return pl ? pl.name : ''; };
  if (room.started && !g.startedAt) bbStart(room);
  // no clock: a blast run ends when a tray cannot be placed, never on a timer
  const ids = Object.keys(st);
  const meId = st[pid] ? pid : ids[0];
  const me = st[meId] || null;
  const oppId = ids.filter(function (k) { return k !== meId; })[0];
  const opp = oppId ? st[oppId] : null;
  return {
    n: BB_N,
    board: me ? me.board.slice() : new Array(BB_N * BB_N).fill(0),
    oppBoard: opp ? opp.board.slice() : new Array(BB_N * BB_N).fill(0),
    pieces: me ? me.pieces : [],
    used: me ? me.used.slice() : [false, false, false],
    score: me ? me.score : 0,
    oppScore: opp ? opp.score : 0,
    pending: me ? me.pending : 0,
    oppPending: opp ? opp.pending : 0,
    sent: me ? me.sent : 0,
    oppSent: opp ? opp.sent : 0,
    streak: me ? me.streak : 0,
    lines: me ? me.lines : 0,
    revive: me ? me.revive : true,
    out: me ? me.out : false,
    oppOut: opp ? opp.out : false,
    setIndex: me ? me.setIndex : 0,
    combo: me ? Math.min(8, me.streak) : 0,
    started: !!g.startedAt,
    solo: false,
    endsAt: g.endsAt || 0,
    seconds: BB_SECONDS,
    over: g.over,
    winner: g.winner,
    winnerName: g.winner ? nameOf(g.winner) : '',
    myName: nameOf(meId),
    oppName: oppId ? nameOf(oppId) : '',
    last: me ? me.last : null,
    setAt: me ? (me.setAt || 0) : 0,
    autoIn: me && me.setAt && !me.used.every(Boolean) ? Math.max(0, 20 - Math.round((Date.now() - me.setAt) / 1000)) : -1
  };
}


// ---- watch together ----------------------------------------------------
// One YouTube video shared by the whole room. The server owns the truth: the
// video, whether it plays, and the second it was at when that was decided.
// Every phone runs its own player and pulls itself back to the room's second,
// so a phone that buffers catches up instead of drifting away.
const WATCH_QUEUE_MAX = 40;
function watchInit() {
  return { video: '', direct: null, title: '', playing: false, at: 0, atMs: Date.now(), seq: 0, by: '', byName: '', queue: [], link: null, search: null };
}
// the rules a watch room asks everyone to read and agree to before they can talk
const ROOM_RULES = [
  'Be decent. Nothing aimed at someone in the room or their family.',
  'Nothing illegal: no threats, no doxxing, nothing sexual involving minors.',
  '18+ rooms are for adults. The age check is not a joke.',
  'One phone, one player. No second account sitting in a game.',
  'The host runs playback in Watch Together until they share control.',
  'No spam: no repeated invites and no links to other rooms.',
  'If the host asks you to stop, stop. They can close the room.'
];
function watchRoom(room) {
  if (!room.watch) room.watch = watchInit();
  const w = room.watch;
  // a group watch is capped at 180 minutes, Discord's own rule. The clock starts with the room's
  // first watch state; at zero playback stops and hosting moves on, and it is never reclaimed.
  if (!w.capAt) {
    w.capAt = Date.now() + 180 * 60 * 1000;
    try {
      setTimeout(function () { watchCap(room); }, 180 * 60 * 1000 + 400);
    } catch (e) {}
  }
  return w;
}
function watchCap(room) {
  const w = watchRoom(room);
  if (w.capDone) return;
  w.capDone = true;
  w.playing = false;
  w.state = 'PAUSED';
  w.reason = 'cap';
  w.at = Number(w.at) || 0;
  w.atMs = Date.now();
  w.startAt = 0;
  w.rev = (w.rev || 0) + 1;
  const others = (room.players || []).filter(function (p) { return p.id !== room.host && p.connected !== false; });
  if (others.length) room.host = others[0].id;
  try { broadcast(room); } catch (e) {}
}
function watchVideoId(str) {
  const s = String(str || '').trim();
  if (!s) return '';
  let m = /^[A-Za-z0-9_-]{11}$/.exec(s);
  if (m) return m[0];
  m = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/|\/v\/)([A-Za-z0-9_-]{11})/.exec(s);
  return m ? m[1] : '';
}
function watchTitleClean(t) {
  return String(t || '').replace(/\s+/g, ' ').trim().slice(0, 120);
}

// a direct file link: mp4/webm played in our own element, or an HLS playlist.
// the link is asked what it answers with, so a page is refused in one line
// instead of showing a broken player to the room
function watchDirectName(u) {
  try {
    const parts = new URL(u).pathname.split('/').filter(Boolean);
    const base = decodeURIComponent(parts[parts.length - 1] || '');
    let clean = watchTitleClean(base.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_+]+/g, ' '));
    // a playlist called index or master names its folder, not itself
    if (/^(index|master|playlist|manifest|prog_index|stream)$/i.test(clean) && parts.length > 1) {
      clean = watchTitleClean(decodeURIComponent(parts[parts.length - 2] || '').replace(/[_+]+/g, ' ')) || clean;
    }
    return clean || 'Video';
  } catch (e) { return 'Video'; }
}
function watchDirectProbe(raw, cb) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch (e) { return cb({ error: 'That is not a link.' }); }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return cb({ error: 'That is not a link.' });
  const url = u.toString();
  const ext = (u.pathname.match(/\.([a-z0-9]{2,5})$/i) || [])[1] || '';
  const extKind = /^m3u8$/i.test(ext) ? 'hls' : (/^(mp4|m4v|webm|ogv|ogg|mov|mp3|m4a|aac)$/i.test(ext) ? 'file' : '');
  let done = false;
  const finish = function (r) { if (done) return; done = true; cb(r); };
  const go = function (target, hops) {
    let lib = https;
    try { lib = new URL(target).protocol === 'http:' ? http : https; } catch (e) { return finish({ error: 'That is not a link.' }); }
    let rq;
    try {
      rq = lib.request(target, { method: 'GET', timeout: 8000, headers: {
        range: 'bytes=0-1',
        accept: '*/*',
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
      } }, function (resp2) {
        if (resp2.statusCode >= 300 && resp2.statusCode < 400 && resp2.headers.location && hops < 4) {
          let nx = resp2.headers.location;
          try { nx = new URL(nx, target).toString(); } catch (e) {}
          try { resp2.resume(); } catch (e) {}
          return go(nx, hops + 1);
        }
        const ct = String(resp2.headers['content-type'] || '').toLowerCase().split(';')[0].trim();
        try { resp2.destroy(); } catch (e) {}
        const hls = /mpegurl|vnd\.apple/.test(ct) || extKind === 'hls';
        if (hls) return finish({ url: url, kind: 'hls', type: ct || 'application/vnd.apple.mpegurl', name: watchDirectName(url) });
        if (/^text\/html|^application\/xhtml/.test(ct)) return finish({ error: 'That link is a page, not a video file.' });
        if (/^video\/|^audio\//.test(ct) || extKind === 'file') return finish({ url: url, kind: 'file', type: ct || 'video/mp4', name: watchDirectName(url) });
        if (!ct || /octet-stream|binary/.test(ct)) return finish({ url: url, kind: 'file', type: ct || 'video/mp4', name: watchDirectName(url) });
        return finish({ error: 'That link is not a video file.' });
      });
    } catch (e) { return finish({ error: 'Could not open that link.' }); }
    rq.on('timeout', function () { try { rq.destroy(); } catch (e) {} finish({ error: 'That link did not answer.' }); });
    rq.on('error', function () { finish({ error: 'Could not open that link.' }); });
    rq.end();
  };
  go(url, 0);
}
// the room's start: everyone ready (or 4s gone by), then one instant both phones play at
function watchStart(room) {
  const w = watchRoom(room);
  w.ready = {};
  w.playing = true;
  w.mediaTime = Math.max(0, Number(w.mediaTime) || 0);
  w.at = w.mediaTime;
  w.atMs = Date.now();
  w.reason = 'play';
  w.startAt = Date.now() + 1200;
  w.seq = (w.seq || 0) + 1;
  w.waitSince = 0;
  broadcast(room);
}
function watchStartSoon(room) {
  const w = watchRoom(room);
  if (w.waitSince) return;
  w.waitSince = Date.now();
  setTimeout(function () {
    const w2 = watchRoom(room);
    if (!w2.waitSince) return;
    w2.waitSince = 0;
    if (!w2.startAt) watchStart(room);
  }, 4000);
}
// the room's timeline: the server owns it, every phone computes the same position from it
function watchPos2(w, nowMs) {
  const now = nowMs || Date.now();
  const anchor = Math.max(0, Number(w.anchorPos) || 0);
  if (w.state === 'PLAYING') return anchor + Math.max(0, (now - (Number(w.anchorAt) || now)) / 1000);
  return anchor;
}
function watchCmdAllowed(room, me, type) {
  const w = watchRoom(room);
  if (w.mode === 'everyone') return true;
  if (type === 'add') return true;
  return room.host === me.id;
}
function watchCmdApply(room, me, c) {
  const w = watchRoom(room);
  const now = Date.now();
  const type = String(c.type || '');
  if (type === 'play') {
    // the timeline is PLAYING from the start instant, not from the tap: a pause later must be
    // able to read the room's real position instead of falling back to the anchor of zero
    w.anchorPos = watchPos2(w, now); w.anchorAt = now + 700; w.resume = true;
    w.state = 'PLAYING'; w.startAt = now + 700;
  } else if (type === 'pause') {
    w.anchorPos = watchPos2(w, now); w.anchorAt = now; w.resume = false; w.startAt = 0;
    w.state = 'PAUSED';
  } else if (type === 'seek') {
    const pos = Math.max(0, Math.min(86400, Number(c.pos) || 0));
    w.anchorPos = pos; w.anchorAt = now + 1500; w.startAt = now + 1500;
    w.resume = (w.state === 'PLAYING' || w.state === 'SCHEDULED');
    w.state = w.resume ? 'PLAYING' : 'PAUSED';
    if (!w.resume) w.anchorAt = now;
  } else if (type === 'skip' || type === 'prev' || type === 'pick') {
    const q = w.queue || [];
    if (q.length) {
      let i = Number(w.index) || 0;
      if (type === 'pick') i = Math.max(0, Math.min(q.length - 1, Number(c.index) || 0));
      else if (type === 'skip') i = Math.min(q.length - 1, i + 1);
      else i = Math.max(0, i - 1);
      w.index = i; w.video = q[i].id || q[i].video || ''; w.title = q[i].title || '';
      w.anchorPos = 0; w.anchorAt = now + 1500; w.startAt = now + 1500; w.resume = true; w.state = 'PLAYING';
    }
  } else {
    return false;
  }
  w.rev = (w.rev || 0) + 1;
  w.playing = (w.state === 'PLAYING' || w.state === 'SCHEDULED');
  w.atMs = now;
  w.mediaTime = w.anchorPos;
  w.at = w.anchorPos;
  w.by = me.id; w.byName = me.name || '';
  return true;
}
function watchPos(w) {
  const base = Math.max(0, Number(w.at) || 0);
  if (!w.playing) return base;
  return base + Math.max(0, (Date.now() - (w.atMs || Date.now())) / 1000);
}

// ---- YouTube search ------------------------------------------------------
// No API key and no service: the server reads YouTube's own results page and
// keeps the video ids and titles. The room stores the last search so both
// phones look at the same list.
function parseYtResults(html) {
  const out = [];
  const seen = {};
  const re = /"videoRenderer":\{"videoId":"([A-Za-z0-9_-]{11})"/g;
  let m;
  while ((m = re.exec(html)) && out.length < 8) {
    const id = m[1];
    if (seen[id]) continue;
    seen[id] = 1;
    const win = html.slice(m.index, m.index + 8000);
    const tm = /"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/.exec(win);
    let title = tm ? tm[1] : '';
    try { title = JSON.parse('"' + title + '"'); } catch (e) {}
    out.push({ video: id, title: String(title).slice(0, 120) });
  }
  return out;
}
function ytSearchInner(q, cb) {
  const body = JSON.stringify({
    context: { client: { clientName: 'WEB', clientVersion: '2.20240101.00.00', hl: 'en', gl: 'US' } },
    query: q
  });
  const req = https.request('https://www.youtube.com/youtubei/v1/search?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8&prettyPrint=false', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'content-length': Buffer.byteLength(body),
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'accept-language': 'en-US,en;q=0.9'
    }
  }, function (r) {
    if (r.statusCode !== 200) { r.resume(); return cb(new Error('inner status ' + r.statusCode)); }
    let buf = '';
    r.setEncoding('utf8');
    r.on('data', function (c) { buf += c; if (buf.length > 4000000) r.destroy(); });
    r.on('end', function () {
      let data = null;
      try { data = JSON.parse(buf); } catch (e) { return cb(new Error('inner parse')); }
      const items = [];
      const seen = {};
      const walk = function (node) {
        if (!node || typeof node !== 'object' || items.length >= 8) return;
        if (Array.isArray(node)) { node.forEach(walk); return; }
        const v = node.videoRenderer;
        if (v && v.videoId && !seen[v.videoId]) {
          const title = (v.title && v.title.runs && v.title.runs[0] && v.title.runs[0].text) || (v.title && v.title.simpleText) || '';
          if (title) {
            seen[v.videoId] = 1;
            const len = (v.lengthText && v.lengthText.simpleText) || '';
            const chan = (v.ownerText && v.ownerText.runs && v.ownerText.runs[0] && v.ownerText.runs[0].text) ||
              (v.longBylineText && v.longBylineText.runs && v.longBylineText.runs[0] && v.longBylineText.runs[0].text) || '';
            items.push({ video: v.videoId, title: title, length: String(len || ''), channel: String(chan || '') });
          }
        }
        Object.keys(node).forEach(function (k) { if (k !== 'videoRenderer') walk(node[k]); });
      };
      walk(data);
      if (!items.length) return cb(new Error('inner no results'));
      cb(null, items);
    });
  });
  req.on('error', function (e) { cb(e); });
  req.setTimeout(9000, function () { req.destroy(new Error('inner timeout')); });
  req.write(body);
  req.end();
}

function ytSearchScrape(q, cb) {
  const url = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q) + '&hl=en&gl=US';
  const req = https.get(url, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36',
      'accept-language': 'en-US,en;q=0.9'
    }
  }, function (r) {
    if (r.statusCode !== 200) { r.resume(); return cb(new Error('status ' + r.statusCode)); }
    let body = '';
    r.setEncoding('utf8');
    r.on('data', function (c) { body += c; if (body.length > 4000000) r.destroy(); });
    r.on('end', function () {
      const items = parseYtResults(body);
      if (!items.length) return cb(new Error('no results'));
      cb(null, items);
    });
  });
  req.on('error', function (e) { cb(e); });
  req.setTimeout(9000, function () { req.destroy(new Error('timeout')); });
}

function ytSearch(q, cb) {
  ytSearchInner(q, function (err, items) {
    if (!err && items && items.length) return cb(null, items);
    ytSearchScrape(q, cb);
  });
}

function watchState(room) {
  const w = watchRoom(room);
  // a sharer who left the room is not sharing any more
  if (w.share && !room.players.some(function (p) { return p.id === w.share.pid && p.connected; })) w.share = null;
  return {
    video: w.video || '',
    title: w.title || '',
    playing: !!w.playing,
    at: Math.round(watchPos(w) * 1000) / 1000,
    mediaTime: Math.round(watchPos2(w) * 1000) / 1000,
    atMs: w.anchorAt || 0,
    startAt: w.startAt || 0,
    rev: w.rev || 0,
    state: w.state || 'PAUSED',
    anchorPos: w.anchorPos || 0,
    mode: w.mode || 'host',
    reason: w.reason || '',
    host: room.host || '',
    seq: w.seq || 0,
    by: w.by || '',
    byName: w.byName || '',
    channel: w.channel || '',
    dur: w.dur || 0,
    capAt: w.capAt || 0,
    queue: (w.queue || []).slice(0, WATCH_QUEUE_MAX),
    local: w.local ? { sound: w.local.sound !== false, pid: w.local.pid, name: w.local.name || 'Video', dur: w.local.dur || 0, playing: !!w.local.playing, at: Math.round((w.local.at || 0) * 1000) / 1000, atMs: w.local.atMs || 0, seq: w.local.seq || 0, cmd: w.local.cmd || '', byName: w.local.byName || '' } : null,
    direct: w.direct ? { url: w.direct.url, kind: w.direct.kind || 'file', type: w.direct.type || '', name: w.direct.name || 'Video', pid: w.direct.pid || '', byName: w.direct.byName || '' } : null,
    link: (w.link && w.link.url) ? { url: w.link.url, title: w.link.title || '', byName: w.link.byName || '', openAt: w.link.openAt || 0 } : null,
    search: (w.search && w.search.items && w.search.items.length) ? { q: w.search.q || '', items: w.search.items.slice(0, 8), byName: w.search.byName || '' } : null
  };
}
function watchSetVideo(room, me, video, title, t) {
  const w = watchRoom(room);
  w.link = null;
  w.local = null;
  w.direct = null;
  w.video = video;
  w.title = watchTitleClean(title);
  // a video that is put on the stage is not playing yet: both phones sit paused on its first
  // second until the host presses play, instead of each one autoplaying from its own load
  w.playing = false;
  w.state = 'PAUSED';
  w.startAt = 0;
  w.at = Math.max(0, Math.min(86400, Number(t) || 0));
  w.atMs = Date.now();
  w.anchorPos = w.at;
  w.anchorAt = w.atMs;
  w.mediaTime = w.at;
  w.rev = (w.rev || 0) + 1;
  w.seq = (w.seq || 0) + 1;
  w.by = me.id;
  w.byName = me.name || '';
  return w;
}


// a zip he picked on his phone: no dependency here, so the central directory is read by hand and
// the entries are inflated with the zlib that Node already has
function zipRead(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) return null;
  let eocd = -1;
  const stop = Math.max(0, buf.length - 66000);
  for (let i = buf.length - 22; i >= stop; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const out = [];
  let total = 0;
  for (let n = 0; n < count && n < 200; n++) {
    if (off + 46 > buf.length || buf.readUInt32LE(off) !== 0x02014b50) break;
    const method = buf.readUInt16LE(off + 10);
    const csize = buf.readUInt32LE(off + 20);
    const usize = buf.readUInt32LE(off + 24);
    const nlen = buf.readUInt16LE(off + 28);
    const elen = buf.readUInt16LE(off + 30);
    const clen = buf.readUInt16LE(off + 32);
    const lho = buf.readUInt32LE(off + 42);
    const name = buf.toString('utf8', off + 46, off + 46 + nlen);
    off += 46 + nlen + elen + clen;
    if (!name || name.slice(-1) === '/') continue;
    if (lho + 30 > buf.length) continue;
    const lnlen = buf.readUInt16LE(lho + 26);
    const lelen = buf.readUInt16LE(lho + 28);
    const start = lho + 30 + lnlen + lelen;
    if (start + csize > buf.length) continue;
    const data = buf.subarray(start, start + csize);
    let raw = null;
    try {
      if (method === 0) raw = Buffer.from(data);
      else if (method === 8) raw = zlib.inflateRawSync(data);
    } catch (e) { raw = null; }
    if (!raw) continue;
    total += raw.length;
    if (total > 12 * 1024 * 1024) break;
    out.push({ name: name, buf: raw, size: usize });
  }
  return out;
}

const STORE_CATS = [
  { id: 'seat', slot: 'seat', name: 'Seat colours', nameAr: 'ألوان الكرسي', items: [
    { id: 'seat-emerald', name: 'Emerald seat', nameAr: 'كرسي زمرد', price: 300, value: '#1f7a53' },
    { id: 'seat-wine', name: 'Wine seat', nameAr: 'كرسي نبيت', price: 300, value: '#7a2340' },
    { id: 'seat-cedar', name: 'Cedar seat', nameAr: 'كرسي أرز', price: 450, value: '#2f6b3a' },
    { id: 'seat-brass', name: 'Brass seat', nameAr: 'كرسي نحاس', price: 600, value: '#9a7434' },
    { id: 'seat-ink', name: 'Ink seat', nameAr: 'كرسي حبر', price: 600, value: '#2b3550' },
    { id: 'seat-rose', name: 'Rose seat', nameAr: 'كرسي ورد', price: 800, value: '#a4456b' }
  ] },
  { id: 'font', slot: 'font', name: 'Font colours', nameAr: 'ألوان الاسم', items: [
    { id: 'font-gold', name: 'Gold name', nameAr: 'اسم ذهبي', price: 250, value: '#e6c982' },
    { id: 'font-mint', name: 'Mint name', nameAr: 'اسم نعنع', price: 150, value: '#9fe0c0' },
    { id: 'font-sky', name: 'Sky name', nameAr: 'اسم سماوي', price: 350, value: '#9fd0ff' },
    { id: 'font-rose', name: 'Rose name', nameAr: 'اسم وردي', price: 450, value: '#ffb3c8' },
    { id: 'font-sand', name: 'Sand name', nameAr: 'اسم رملي', price: 500, value: '#f0e0b8' }
  ] },
  { id: 'emote', slot: 'emote', name: 'Emotes', nameAr: 'إيموجي', items: [
    { id: 'emote-clap', name: 'Clap', nameAr: 'تصفيق', price: 150, value: 'clap' },
    { id: 'emote-laugh', name: 'Laugh', nameAr: 'ضحك', price: 150, value: 'laugh' },
    { id: 'emote-fire', name: 'Fire', nameAr: 'نار', price: 250, value: 'fire' },
    { id: 'emote-crown', name: 'Crown', nameAr: 'تاج', price: 300, value: 'crown' },
    { id: 'emote-cedar', name: 'Cedar', nameAr: 'أرزة', price: 350, value: 'cedar' },
    { id: 'emote-tea', name: 'Tea', nameAr: 'شاي', price: 400, value: 'tea' }
  ] },
  { id: 'table', slot: 'table', name: 'Game tables', nameAr: 'طاولات', items: [
    { id: 'table-cedar', name: 'Cedar table', nameAr: 'طاولة أرز', price: 500, value: 'table', tint: '#3f8a52' },
    { id: 'table-stone', name: 'Stone table', nameAr: 'طاولة حجر', price: 700, value: 'table', tint: '#8d8a80' },
    { id: 'table-night', name: 'Night table', nameAr: 'طاولة ليل', price: 900, value: 'table', tint: '#5a6a9a' },
    { id: 'table-brass', name: 'Brass table', nameAr: 'طاولة نحاس', price: 1200, value: 'table', tint: '#b58b3f' }
  ] },
  { id: 'badge', slot: 'badge', name: 'Badges', nameAr: 'شارات', items: [
    { id: 'badge-first', name: 'First win', nameAr: 'أول فوز', price: 200, value: 'badge', tint: '#e6c982' },
    { id: 'badge-streak', name: 'Three in a row', nameAr: 'ثلاثة ورا بعض', price: 400, value: 'badge', tint: '#9fe0c0' },
    { id: 'badge-host', name: 'Table host', nameAr: 'مضيف', price: 500, value: 'badge', tint: '#9fd0ff' },
    { id: 'badge-night', name: 'Night owl', nameAr: 'سهران', price: 600, value: 'badge', tint: '#ffb3c8' }
  ] },
  { id: 'booster', slot: 'booster', name: 'Boosters', nameAr: 'معزّزات', items: [
    { id: 'boost-xp', name: 'Double XP, 3 games', nameAr: 'دبل خبرة، ٣ جلسات', price: 400, value: 'booster', tint: '#9fd0ff' },
    { id: 'boost-coins', name: 'Double coins, 3 games', nameAr: 'دبل عملات، ٣ جلسات', price: 500, value: 'booster', tint: '#e6c982' },
    { id: 'boost-luck', name: 'Lucky die, one game', nameAr: 'زهر محظوظ، جلسة', price: 600, value: 'booster', tint: '#9fe0c0' }
  ] }
];

function storeItem(id) {
  for (let i = 0; i < STORE_CATS.length; i++) {
    const c = STORE_CATS[i];
    for (let k = 0; k < c.items.length; k++) if (c.items[k].id === id) return { cat: c, item: c.items[k] };
  }
  return null;
}

// what this player is wearing, read once and kept on the player object
async function attachLook(pool, uid, player) {
  if (!pool || !player) return;
  try {
    const rows = await pool.query('select item_id from user_items where user_id = $1 and equipped = true', [uid]);
    rows.rows.forEach(function (r) {
      const hit = storeItem(r.item_id);
      if (!hit) return;
      if (hit.cat.slot === 'seat') player.seatColour = hit.item.value;
      if (hit.cat.slot === 'font') player.nameColour = hit.item.value;
      if (hit.cat.slot === 'table') player.tableSkin = hit.item.tint || '#3f8a52';
    });
  } catch (e) {}
}

async function storeOwned(pool, uid) {
  const rows = await pool.query('select item_id, equipped from user_items where user_id = $1', [uid]);
  const owned = {}, equipped = {};
  rows.rows.forEach(function (r) {
    owned[r.item_id] = true;
    if (r.equipped) { const hit = storeItem(r.item_id); if (hit) equipped[hit.cat.slot] = r.item_id; }
  });
  return { owned: owned, equipped: equipped };
}

const DEV_TOKEN = process.env.DEV_GRANT_TOKEN || 'design-only-7c41a9';

const server = http.createServer(function (req, res) {
  const u = new URL(req.url, 'http://x');
  const p = u.pathname;

  if (req.method === 'POST' && p === '/api/create') {
    return readBody(req, function (b) {
      if (ageFromDob(b.dob) === null) return json(res, 403, { error: 'Your age is needed to play.', needAge: true });
      const id = crypto.randomUUID();
      const isPublic = !!b.public;
      const code = isPublic ? newPublicCode() : newCode();
      const room = newRoom(code, id);
      // a room's kind is set once, at creation, and never changes: watch rooms are not games
      room.kind = (b.game === 'watch') ? 'watch' : 'game';
      if (room.kind === 'watch') { room.rules = ROOM_RULES.slice(); room.rulesVersion = 1; }
      room.name = cleanRoomName(b.roomName) || (cleanName(b.name) || 'Host') + "'s room";
      room.public = isPublic;
      room.age = ageFromDob(b.dob);
      room.lang = String(b.lang || 'en').toLowerCase() === 'ar' ? 'ar' : 'en';
      // the bet is symmetric: a 20 bet pays 20 and costs 20, a 5 bet pays 5 and costs 5.
      // a friendly room carries no bet at all, so nothing is paid and nothing is taken.
      const eco = economyFor(b.game);
      const asked = Number(b.stake);
      // a friendly room is always allowed; otherwise the bet has to be one this game offers
      room.stake = (asked === 0) ? 0 : (eco.bets.indexOf(asked) > -1 ? asked : (eco.bets.length ? eco.bets[0] : 0));
      room.game = b.game === 'watch' ? 'watch' : b.game === 'tod' ? 'tod' : b.game === 'escape' ? 'escape' : b.game === 'xo' ? 'xo' : b.game === 'hang' ? 'hang' : b.game === 'odd' ? 'odd' : (b.game === 'cc' || b.game === 'ccp') ? 'cc' : b.game === 'ludo' ? 'ludo' : b.game === 'sl' ? 'sl' : b.game === 'c4' ? 'c4' : b.game === 'prop' ? 'prop' : b.game === 'bb' ? 'bb' : b.game === 'ihj' ? 'ihj' : 'nhie';
      if (b.game === 'ccp') { room.ccPlus = true; room.ccStack = true; }
      room.mature = (room.game === 'tod' && b.mature && room.age !== null && room.age >= 18 && (b.category || room.category || 'popular') !== 'teens');
      room.category = CATEGORIES[b.category] ? b.category : 'popular';
      if (room.game === 'escape') {
        room.esc = escInit(b.chapter);
        room.decks = [];
        room.deck = [];
      } else if (room.game === 'c4') {
        room.c4 = c4Init();
        room.decks = [];
        room.deck = [];
      } else if (room.game === 'prop') {
        room.prop = propInit();
        room.decks = [];
        room.deck = [];
      } else if (room.game === 'sl') {
        room.sl = slInit();
        room.decks = [];
        room.deck = [];
      } else if (room.game === 'bb') {
        room.bb = bbInit();
        room.decks = [];
        room.deck = [];
      } else if (room.game === 'ludo') {
        room.ludo = ludoInit();
        room.decks = [];
        room.deck = [];
      } else if (room.game === 'cc') {
        room.cc = ccInit();
        room.decks = [];
        room.deck = [];
      } else if (room.game === 'odd') {
        room.odd = oddInit();
        room.decks = [];
        room.deck = [];
      } else if (room.game === 'xo' || room.game === 'hang') {
        if (room.game === 'xo') room.xo = xoInit(); else room.hang = hangInit();
        room.decks = [];
        room.deck = [];
      } else if (room.game !== 'tod') {
        room.decks = ['cat:' + room.category];
        room.deck = buildDeck(room.decks);
      }
      if (room.game === 'tod') {
        const src = room.mature ? TOD18 : TOD;
        room.piles = { truth: shuffle((src.truths || []).slice()), dare: shuffle((src.dares || []).slice()) };
        room.deck = [];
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
      room.pinHash = isPublic ? null : pinHash(b.pin);
      room.players.push({ id: id, device: String(b.device || '').slice(0, 40), name: cleanName(b.name) || 'Host', avatar: cleanAvatar(b.avatar), photo: cleanPhoto(b.photo), answer: null, score: 0, have: 0, not: 0, connected: false, age: room.age === undefined ? null : room.age, age18: (room.age === undefined || room.age === null) ? null : room.age >= 18, lang: String(b.lang || '').toLowerCase() === 'ar' ? 'ar' : 'en' });
      bindSeat(req, room.players[room.players.length - 1]);
      rooms.set(code, room);
      saveRooms();
      return json(res, 200, { code: code, playerId: id, token: id });
    });
  }

  if (req.method === 'POST' && p === '/api/join') {
    return readBody(req, function (b) {
      if (ageFromDob(b.dob) === null) return json(res, 403, { error: 'Your age is needed to play.', needAge: true });
      const code = String(b.code || '').toUpperCase().trim();
      const room = rooms.get(code);
      if (!room) return json(res, 404, { error: 'no room with that code' });
      if (Array.isArray(room.kicked) && room.kicked.length && b.device && room.kicked.indexOf(String(b.device)) > -1) {
        return json(res, 403, { error: 'you were removed from this room', kicked: true });
      }
      // a public room is open to anyone: it never asks for a PIN, whatever was stored
      const needsPin = !!room.pinHash && !room.public;
      if (needsPin) {
        if (!b.pin) return json(res, 401, { error: 'pin', needsPin: true });
        if (pinHash(b.pin) !== room.pinHash) return json(res, 403, { error: 'wrong pin', needsPin: true });
      }
      if (room.game === 'escape' && room.players.length >= 2) return json(res, 409, { error: 'this room is for two players' });
      if (room.players.length >= 12) return json(res, 409, { error: 'room is full' });
      // the same phone coming back: hand it its own seat instead of adding a second one
      const dev = String(b.device || '').slice(0, 40);
      // a test seat added twice must be one seat: drop any stale copy of this bot first, so the
      // player list never shows a disconnected Claude next to a connected one
      if (TEST_MODE && b.botSeat && dev) {
        const botName = cleanName(b.name) || '';
        const keep = room.players.filter(function (p) { return p.device === dev && p.connected; })[0] || null;
        room.players = room.players.filter(function (p) {
          if (p === keep) return true;
          if (p.device === dev) return false;
          if (!p.connected && botName && cleanName(p.name) === botName) return false;
          return true;
        });
        if (keep) {
          keep.connected = true;
          if (keep.away !== undefined) keep.away = false;
          // a seat takes the room rules as it sits down, like a phone that walks in and agrees,
          // so it is never turned away from chat or a move with needsRules
          keep.agreedRules = room.rulesVersion || 1;
          broadcast(room);
          return json(res, 200, { code: code, playerId: keep.id, token: keep.id, resumed: true, roomName: room.name || 'Room', game: room.game || 'nhie', mature: !!room.mature, category: room.category || 'popular', categoryLabel: categoryOf(room.category).label });
        }
      }
      if (dev) {
        const again = room.players.filter(function (p) { return p.device && p.device === dev; })[0];
        if (again) {
          again.connected = true;
          if (again.away !== undefined) again.away = false;
          if (b.name) again.name = cleanName(b.name) || again.name;
          broadcast(room);
          return json(res, 200, { code: code, playerId: again.id, token: again.id, resumed: true, roomName: room.name || 'Room', game: room.game || 'nhie', mature: !!room.mature, category: room.category || 'popular', categoryLabel: categoryOf(room.category).label });
        }
      }
      const age = ageFromDob(b.dob);
      if (room.mature && age !== null && age < 18) return json(res, 403, { error: '18+ only', underage: true });
      const id = crypto.randomUUID();
      if (String(b.lang || '').toLowerCase() === 'ar') room.lang = 'ar';
      const watching = seatedPlayers(room).length >= seatCap(room.game);
      room.players.push({ id: id, device: String(b.device || '').slice(0, 40), name: cleanName(b.name) || 'Player', avatar: cleanAvatar(b.avatar), photo: cleanPhoto(b.photo), answer: null, score: 0, have: 0, not: 0, connected: false, watching: watching, age: age, age18: age === null ? null : age >= 18, lang: String(b.lang || '').toLowerCase() === 'ar' ? 'ar' : 'en' });
      bindSeat(req, room.players[room.players.length - 1]);
      // a seat accepts the rules on the way in; a phone is asked to read them and tap agree
      if (TEST_MODE && b.botSeat) room.players[room.players.length - 1].agreedRules = room.rulesVersion || 1;
      if (room.game === 'odd') oddSync(room);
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
      players: room.players.map(function (p) { return { id: p.id, name: p.name, avatar: p.avatar, have: p.have || 0, not: p.not || 0, connected: !!p.connected, bot: !!p.bot, botName: p.botName || '', botNameAr: p.botNameAr || '', botFace: p.botFace || '', botSince: p.botSince || 0 }; }),
      chat: room.chat || [],
      mode: room.mode || 'fingers',
      lang: room.lang || 'en',
      game: room.game || 'nhie',
      ccPlus: !!room.ccPlus,
      mature: !!room.mature,
      category: room.category || 'popular',
      piles: room.piles || null,
      answeredCards: room.answeredCards || 0,
      skippedCards: room.skippedCards || 0,
      hasPin: !!room.pinHash,
      decks: room.decks || DECKS.slice(),
      custom: room.custom || [],
      name: room.name || 'Room',
      started: !!room.started,
      turnId: room.turnId || null,
      index: room.index || 0,
      state: room[room.game || 'nhie'] || (room.game === 'escape' ? room.esc : null) || (room.game === 'bb' ? room.bb : null) || null,
      locked: !!room.locked
    });
  }

  if (req.method === 'POST' && p === '/api/restore') {
    return readBody(req, function (b) {
      const code = String(b.code || '').toUpperCase();
      if (!code || code.length < 4) return json(res, 400, { error: 'bad code' });
      if (rooms.has(code)) return json(res, 200, { ok: true, existed: true });
      if (closedCodes.indexOf(code) > -1) return json(res, 410, { error: 'this room was closed' });
      const snap = b.snapshot || {};
      if (!Array.isArray(snap.players) || !snap.players.length) {
        return json(res, 400, { error: 'bad snapshot' });
      }
      if (!Array.isArray(snap.deck)) snap.deck = [];
      const room = {
        code: code,
        host: snap.players[0].id,
        deck: snap.deck.slice(0, 4000).map(function (c) { return { text: String(c.text || '').slice(0, 200), tier: String(c.tier || 'party'), by: c.by || undefined }; }),
        decks: Array.isArray(snap.decks) && snap.decks.length ? snap.decks.filter(function (d) { return DECKS.indexOf(d) > -1; }) : DECKS.slice(),
        custom: Array.isArray(snap.custom) ? snap.custom.slice(0, 2000) : [],
        index: Math.max(0, Math.min(Number(snap.index) || 0, snap.deck.length || 0)),
        players: snap.players.slice(0, 12).map(function (p) {
          return { id: String(p.id), name: cleanName(p.name) || 'Player', avatar: cleanAvatar(p.avatar), photo: cleanPhoto(p.photo), answer: null, score: 0, have: Number(p.have) || 0, not: Number(p.not) || 0, connected: false, conns: 0 };
        }),
        clients: new Set(),
        advanceAt: 0,
        name: String(snap.name || 'Room').slice(0, 24),
        public: false,
        game: ['nhie', 'tod', 'escape', 'xo', 'hang', 'odd', 'cc', 'ludo', 'sl', 'c4', 'prop', 'ihj', 'bb'].indexOf(snap.game) > -1 ? snap.game : 'nhie',
        esc: snap.game === 'escape' ? escInit() : null,
        xo: snap.game === 'xo' ? xoInit() : null,
        hang: snap.game === 'hang' ? hangInit() : null,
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
      room.ludo = snap.game === 'ludo' ? ludoInit() : null;
      room.sl = snap.game === 'sl' ? slInit() : null;
      room.c4 = snap.game === 'c4' ? c4Init() : null;
      room.cc = snap.game === 'cc' ? ccInit() : null;
      room.prop = snap.game === 'prop' ? propInit() : null;
      room.bb = snap.game === 'bb' ? bbInit() : null;
      room.ihj = snap.game === 'ihj' ? ihjInit() : null;
      room.odd = snap.game === 'odd' ? oddInit() : null;
      room.hang = snap.game === 'hang' ? hangInit() : null;
      room.xo = snap.game === 'xo' ? xoInit() : null;
      room.esc = snap.game === 'escape' ? escInit() : null;
      // put the game itself back: the same board, the same turn, the same scores
      if (snap.state && typeof snap.state === 'object' && room[room.game]) {
        const keep = room[room.game];
        Object.keys(keep).forEach(function (k) { delete keep[k]; });
        Object.assign(keep, snap.state);
      }
      if (snap.turnId) room.turnId = String(snap.turnId);
      if (typeof snap.started === 'boolean') room.started = snap.started;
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
    if (me.bot || me.botSince || me.botName) { me.bot = false; me.botSince = 0; me.botName = ''; me.botNameAr = ''; me.botFace = ''; me.botAt = 0; }
    // what this phone wears comes from its account, so a seat colour is there next time
    try {
      const poolL = dbPool();
      if (poolL) {
        userFromToken(poolL, cookieOf(req) || tokenFrom(req)).then(function (u) {
          if (!u) return null;
          return attachLook(poolL, u.id, me).then(function () { broadcast(room); });
        }).catch(function () {});
      }
    } catch (e) {}
    res.pid = pid;
    room.clients.add(res);
    res.write('data: ' + JSON.stringify(publicState(room, pid)) + '\n\n');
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
      // a confession is the point this game counts: the scoreboard pill is the running total, so
      // answering has to move it, not only the hidden per-deck tally
      if (b.answer === 'have') {
        me.have = (me.have || 0) + 1;
        if (room.game === 'nhie') me.score = (me.score || 0) + 1;
      } else me.not = (me.not || 0) + 1;
      bump(room, tierOf(room, room.index), b.answer, me.id);
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/kick') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.host !== me.id) return json(res, 403, { error: 'only the host can remove a player' });
      const target = room.players.find(function (x) { return x.id === b.target; });
      if (!target) return json(res, 404, { error: 'no such player' });
      if (target.id === me.id) return json(res, 400, { error: 'that is you' });
      room.kicked = Array.isArray(room.kicked) ? room.kicked : [];
      if (room.kicked.indexOf(target.id) === -1) room.kicked.push(target.id);
      if (target.device && room.kicked.indexOf(target.device) === -1) room.kicked.push(target.device);
      sendTo(room, target.id, { kicked: true, by: me.name || 'The host' });
      room.players = room.players.filter(function (x) { return x.id !== target.id; });
      if (room.game === 'odd') oddSync(room);
      if (room.turnId === target.id) room.turnId = room.players[0] ? room.players[0].id : null;
      if (room.prop) {
        const g = room.prop;
        if (g.seats) g.seats = g.seats.filter(function (s) { return s.pid !== target.id; });
        if (g.seats && g.seats.length) {
          const wasTurn = g.turn >= g.seats.length;
          if (wasTurn) g.turn = 0;
          const seat = g.seats[g.turn];
          if (seat && g.phase !== 'over') { g.phase = 'roll'; g.pending = null; g.pendPrice = 0; }
        }
      }
      if (room.xo || room.hang || room.odd || room.cc) { /* those games read room.players live */ }
      propLogIfAny(room, (target.name || 'A player') + ' was removed by the host.');
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/report') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const target = room.players.find(function (x) { return x.id === b.target; });
      if (!target) return json(res, 404, { error: 'no such player' });
      const rec = {
        at: new Date().toISOString(),
        code: room.code,
        room: room.name || 'Room',
        public: !!room.public,
        game: room.game || 'nhie',
        reporter: { id: me.id, name: me.name || 'Player' },
        reported: { id: target.id, name: target.name || 'Player' },
        reason: String(b.reason || '').slice(0, 200),
        message: String(b.message || '').slice(0, 500)
      };
      try { fs.appendFileSync(path.join(__dirname, 'reports.jsonl'), JSON.stringify(rec) + '\n'); } catch (e) {}
      console.log('report', rec.code, rec.reporter.name, '->', rec.reported.name);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/age') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const age = ageFromDob(b.dob);
      if (age === null) return json(res, 400, { error: 'bad date' });
      me.age = age;
      me.age18 = age >= 18;
      if (room.mature && !me.age18) return json(res, 403, { error: '18+ only', underage: true });
      broadcast(room);
      return json(res, 200, { ok: true, age: age });
    });
  }

  if (req.method === 'POST' && p === '/api/guess') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game === 'tod') return json(res, 400, { error: 'not this game' });
      const n = Number(b.n);
      if (!(n >= 0 && n <= 12)) return json(res, 400, { error: 'bad guess' });
      me.guess = n;
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/dare/vote') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'tod' || !room.current || room.current.kind !== 'dare') return json(res, 400, { error: 'no dare open' });
      const v = b.vote === 'chickened' ? 'chickened' : 'done';
      room.dareVotes = room.dareVotes || {};
      room.dareVotes[me.id] = v;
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
      if (room.game !== 'tod' && room.game !== 'nhie') return json(res, 400, { error: 'not a deck room' });
      if (room.host !== b.playerId) return json(res, 403, { error: 'only the host can change the deck' });
      const mature = !!b.mature && (room.category || 'popular') !== 'teens' && everyone18(room);
      if (room.game === 'nhie') {
        room.mature = mature;
        nhieRebuild(room);
        broadcast(room);
        return json(res, 200, { ok: true, mature: mature, cards: room.deck.length });
      }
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
      room.dareAt = kind === 'dare' ? Date.now() + 30000 : 0;
      room.dareVotes = {};
      if (kind === 'dare') room.dareCounted = false; else me.truths = (me.truths || 0) + 1;
      if (kind === 'dare') {
        // when the ring runs out the room has to hear about it, so the vote closes on its own
        if (room.dareTimer) clearTimeout(room.dareTimer);
        const dareCode = room.code;
        room.dareTimer = setTimeout(function () {
          const r2 = rooms.get(dareCode);
          if (!r2 || !r2.current || r2.current.kind !== 'dare') return;
          broadcast(r2);
        }, Math.max(1000, (room.dareAt || 0) - Date.now() + 1200));
      }
      broadcast(room);
      return json(res, 200, { ok: true, card: room.current });
    });
  }

  if (req.method === 'POST' && p === '/api/ihj/letter') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'ihj') return json(res, 400, { error: 'not this game' });
      const g = ihjRoom(room);
      if (g.phase !== 'pick') return json(res, 400, { error: 'round already on' });
      const poolAll = String(b.lang || 'ar') === 'en' ? IHJ_LETTERS_EN : IHJ_LETTERS;
      const asked = String(b.letter || '').trim();
      let letter = '';
      if (asked && poolAll.indexOf(asked) > -1) {
        letter = asked;
      } else {
        const pool = poolAll.filter(function (L) { return g.used.indexOf(L) === -1; });
        letter = (pool.length ? pool : poolAll)[Math.floor(Math.random() * (pool.length || poolAll.length))];
      }
      g.letter = letter;
      g.used = g.used.indexOf(letter) === -1 ? g.used.concat([letter]) : g.used;
      g.answers = {};
      g.phase = 'play';
      g.round = (g.round || 0) + 1;
      g.stoppedBy = '';
      g.stopAt = 0;
      broadcast(room);
      return json(res, 200, { ok: true, letter: letter });
    });
  }

  if (req.method === 'POST' && p === '/api/ihj/answers') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'ihj') return json(res, 400, { error: 'not this game' });
      const g = ihjRoom(room);
      if (g.phase !== 'play' && g.phase !== 'stopping') return json(res, 200, { ok: true, ignored: true });
      const src = b.answers && typeof b.answers === 'object' ? b.answers : {};
      const keep = {};
      ihjCats(g).forEach(function (c) {
        const v = String(src[c.id] || '').slice(0, 40);
        if (v) keep[c.id] = v;
      });
      g.answers[me.id] = keep;
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/ihj/stop') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'ihj') return json(res, 400, { error: 'not this game' });
      const g = ihjRoom(room);
      if (g.phase !== 'play') return json(res, 200, { ok: true, ignored: true });
      g.phase = 'stopping';
      g.stopAt = Date.now() + 4000;
      g.stoppedBy = me.name || '';
      broadcast(room);
      const stopCode = room.code;
      setTimeout(function () {
        const r2 = rooms.get(stopCode);
        if (!r2 || r2.game !== 'ihj') return;
        const g2 = ihjRoom(r2);
        if (g2.phase !== 'stopping') return;
        ihjScore(g2, r2);
        broadcast(r2);
      }, 4200);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/ihj/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'ihj') return json(res, 400, { error: 'not this game' });
      const g = ihjRoom(room);
      if (g.phase !== 'reveal') return json(res, 200, { ok: true, ignored: true });
      g.phase = 'pick';
      g.letter = '';
      g.answers = {};
      g.last = null;
      g.stoppedBy = '';
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/ihj/cats') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'ihj') return json(res, 400, { error: 'not this game' });
      const g = ihjRoom(room);
      const cats = ihjCats(g).slice();
      if (b.remove) {
        if (cats.length <= 2) return json(res, 400, { error: 'keep at least two' });
        g.cats = cats.filter(function (c) { return c.id !== String(b.remove); });
      } else if (b.add && (b.add.en || b.add.ar)) {
        const id = 'x' + Math.random().toString(36).slice(2, 8);
        g.cats = cats.concat([{ id: id, en: String(b.add.en || '').slice(0, 24), ar: String(b.add.ar || b.add.en || '').slice(0, 24), custom: true }]);
      } else {
        return json(res, 400, { error: 'nothing to change' });
      }
      broadcast(room);
      return json(res, 200, { ok: true, cats: ihjCats(g) });
    });
  }

  if (req.method === 'POST' && p === '/api/xo/pick') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'xo') return json(res, 400, { error: 'not an x o room' });
      if (!room.started) return json(res, 400, { error: 'not started' });
      const x = xoRoom(room);
      if (x.done) return json(res, 400, { error: 'game over' });
      const cell = Number(b.cell);
      if (!(cell >= 0 && cell <= 8)) return json(res, 400, { error: 'bad square' });
      if (x.board[cell]) return json(res, 400, { error: 'that square is gone' });
      const marks = xoMarks(room);
      if (x.picks[me.id] != null) return json(res, 400, { error: 'you already picked' });
      x.picks[me.id] = cell;
      const ids = room.players.slice(0, 2).map(function (p) { return p.id; });
      const ready = ids.length < 2 || ids.every(function (id) { return x.picks[id] != null; });
      if (!ready) { broadcast(room); return json(res, 200, { ok: true, waiting: true }); }
      const picks = ids.map(function (id) { return { id: id, cell: x.picks[id], mark: marks[id] || 'X' }; }).filter(function (p) { return p.cell != null; });
      if (picks.length === 2 && picks[0].cell === picks[1].cell) {
        x.board[picks[0].cell] = '#';
        x.last = { burn: picks[0].cell };
      } else {
        picks.forEach(function (p) { if (p.cell != null && !x.board[p.cell]) x.board[p.cell] = p.mark; });
        x.last = { cells: picks.map(function (p) { return p.cell; }) };
      }
      x.picks = {};
      const xr = xoCheck(x.board);
      if (xr) {
        x.winner = xr.winner; x.line = xr.line; x.done = true;
        if (xr.winner !== 'draw') {
          const wid = room.players.filter(function (pp) { return (marks[pp.id] || 'X') === xr.winner; })[0];
          if (wid) x.wins[wid.id] = (x.wins[wid.id] || 0) + 1;
          if (wid && x.wins[wid.id] >= 2) x.matchOver = true;
        }
      }
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/xo/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'xo') return json(res, 400, { error: 'not an x o room' });
      const x = xoRoom(room);
      if (!x.done) return json(res, 400, { error: 'round still on' });
      const wins = x.wins, matchOver = x.matchOver;
      room.xo = xoInit();
      room.xo.wins = wins;
      room.xo.matchOver = matchOver;
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/xo/reset') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'xo') return json(res, 400, { error: 'not an x o room' });
      room.xo = xoInit();
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/odd/custom') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'odd') return json(res, 400, { error: 'not an imposter room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.host !== me.id) return json(res, 403, { error: 'only the host adds words' });
      const word = String(b.word || '').replace(/\s+/g, ' ').trim().slice(0, 24);
      const hint = String(b.hint || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (word.length < 2) return json(res, 400, { error: 'type a word first' });
      if (!Array.isArray(room.oddCustom)) room.oddCustom = [];
      if (room.oddCustom.length >= 30) return json(res, 400, { error: 'that is 30 words already, enough for tonight' });
      const dup = room.oddCustom.some(function (c) { return c.word.toLowerCase() === word.toLowerCase(); });
      if (dup) return json(res, 400, { error: 'that word is already in the rotation' });
      room.oddCustom.push({ word: word, hint: hint, by: me.name });
      broadcast(room);
      return json(res, 200, { ok: true, count: room.oddCustom.length, word: word });
    });
  }

  if (req.method === 'POST' && p === '/api/odd/mode') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'odd') return json(res, 400, { error: 'not an imposter room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const o = oddRoom(room);
      const ids = room.players.map(function (p) { return p.id; });
      if (ids.length > 2 && b.mode === 'set') return json(res, 400, { error: 'setting the word is for two players' });
      o.mode = b.mode === 'set' ? 'set' : 'deal';
      o.phase = o.mode === 'set' ? 'set' : 'deal';
      o.word = ''; o.hint = ''; o.oddId = null; o.setterId = null;
      o.clues = []; o.votes = {}; o.revealed = null; o.round = 0;
      if (o.mode === 'deal') oddDeal(room);
      broadcast(room);
      return json(res, 200, { ok: true, mode: o.mode });
    });
  }

  if (req.method === 'POST' && p === '/api/odd/set') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'odd') return json(res, 400, { error: 'not an imposter room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const o = oddRoom(room);
      const ids = room.players.map(function (p) { return p.id; });
      if (ids.length !== 2) return json(res, 400, { error: 'setting the word is for two players' });
      if (o.mode !== 'set' || o.phase !== 'set') return json(res, 400, { error: 'the round already started' });
      const word = String(b.word || '').replace(/\s+/g, ' ').trim().slice(0, 24);
      const hint = String(b.hint || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (word.length < 2) return json(res, 400, { error: 'type a word first' });
      o.word = word;
      o.hint = hint;
      o.cat = '';
      o.round = (o.round || 0) + 1;
      const other = ids.filter(function (id) { return id !== me.id; })[0];
      // the writer chooses: keep the word, or hand it over and bluff as the imposter
      const hold = b.hold === 'them' ? 'them' : 'me';
      o.setterId = me.id;
      o.hold = hold;
      o.oddId = hold === 'me' ? other : me.id;
      o.phase = 'clue';
      o.order = ids.slice();
      o.turnIdx = 0;
      o.clues = [];
      o.votes = {};
      o.revealed = null;
      o.startedAt = o.startedAt || Date.now();
      ids.forEach(function (id) { if (typeof o.scores[id] !== 'number') o.scores[id] = 0; });
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/odd/clue') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'odd') return json(res, 400, { error: 'not an odd one out room' });
      const o = oddRoom(room);
      if (!room.started) return json(res, 400, { error: 'not started' });
      if (o.phase === 'deal') o.phase = 'clue';
      if (o.phase !== 'clue') return json(res, 400, { error: 'not the clue stage' });
      const turnId = o.order[o.turnIdx];
      if (turnId !== me.id) return json(res, 403, { error: 'not your turn' });
      const text = String(b.text || '').trim().replace(/\s+/g, ' ').slice(0, 24);
      if (!text) return json(res, 400, { error: 'type a clue' });
      o.clues.push({ pid: me.id, text: text });
      o.turnIdx += 1;
      if (o.turnIdx >= o.order.length) { o.turnIdx = 0; o.phase = room.players.length === 2 ? 'call' : 'vote'; }
      broadcast(room);
      return json(res, 200, { ok: true, phase: o.phase });
    });
  }

  if (req.method === 'POST' && p === '/api/odd/vote') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'odd') return json(res, 400, { error: 'not an odd one out room' });
      const o = oddRoom(room);
      if (o.phase !== 'vote') return json(res, 400, { error: 'not the vote stage' });
      const target = String(b.targetId || '');
      const ids = room.players.map(function (p) { return p.id; });
      if (ids.indexOf(target) === -1) return json(res, 400, { error: 'no such player' });
      if (target === me.id) return json(res, 400, { error: 'you cannot vote for yourself' });
      o.votes[me.id] = target;
      const voters = room.players.filter(function (p) { return p.connected; }).map(function (p) { return p.id; });
      const need = voters.length >= 2 ? voters : ids;
      if (need.every(function (id) { return !!o.votes[id]; })) {
        const tally = {};
        Object.keys(o.votes).forEach(function (v) { tally[o.votes[v]] = (tally[o.votes[v]] || 0) + 1; });
        let top = null, topN = -1, tie = false;
        Object.keys(tally).forEach(function (id) { if (tally[id] > topN) { top = id; topN = tally[id]; tie = false; } else if (tally[id] === topN) tie = true; });
        const caught = !!top && !tie && top === o.oddId;
        let eliminatedId = null, matchOver = false, matchWinner = null;
        o.out = o.out || {};
        if (caught) {
          o.out[o.oddId] = true; eliminatedId = o.oddId; matchOver = true; matchWinner = 'crew';
        } else if (top && !tie) {
          o.out[top] = true; eliminatedId = top;
          const alive = ids.filter(function (id) { return !o.out[id]; });
          if (alive.length <= 2 && alive.indexOf(o.oddId) > -1) { matchOver = true; matchWinner = 'odd'; }
        }
        o.gameOver = !!matchOver;
        o.matchWinner = matchWinner;
        if (caught) {
          o.scores[top] = (o.scores[top] || 0); // the odd one scores nothing
          ids.forEach(function (id) { if (id !== o.oddId) o.scores[id] = (o.scores[id] || 0) + 1; });
        } else {
          o.scores[o.oddId] = (o.scores[o.oddId] || 0) + 2;
        }
        o.revealed = {
          oddId: o.oddId, oddName: oddName(room, o.oddId), word: o.word, cat: o.cat, hint: o.hint || '',
          votes: tally, topId: top, tie: tie, caught: caught,
          ballots: ids.filter(function (id) { return !!o.votes[id]; }).map(function (id) {
            return { from: id, fromName: oddName(room, id), to: o.votes[id], toName: oddName(room, o.votes[id]), right: o.votes[id] === o.oddId };
          }),
          iVotedRight: o.votes[me.id] === o.oddId,
          eliminatedId: eliminatedId, eliminatedName: eliminatedId ? oddName(room, eliminatedId) : '',
          matchOver: matchOver, matchWinner: matchWinner
        };
        o.phase = 'reveal';
      }
      broadcast(room);
      return json(res, 200, { ok: true, phase: o.phase });
    });
  }

  if (req.method === 'POST' && p === '/api/odd/call') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'odd') return json(res, 400, { error: 'not an odd one out room' });
      const o = oddRoom(room);
      if (o.phase !== 'call') return json(res, 400, { error: 'not the call stage' });
      const ids = room.players.map(function (p) { return p.id; });
      if (ids.length !== 2) return json(res, 400, { error: 'a call is for two players' });
      if (me.id === o.oddId) return json(res, 403, { error: 'the imposter does not call it' });
      const call = b.call === 'clean' ? 'clean' : 'odd';
      o.calls = o.calls || {};
      o.calls[me.id] = call;
      const right = call === 'odd';
      if (right) { ids.forEach(function (id) { if (id !== o.oddId) o.scores[id] = (o.scores[id] || 0) + 2; }); }
      else { o.scores[o.oddId] = (o.scores[o.oddId] || 0) + 2; }
      o.revealed = {
        mode: 'call', oddId: o.oddId, oddName: oddName(room, o.oddId), word: o.word, cat: o.cat, hint: o.hint || '',
        call: call, callById: me.id, callByName: me.name, right: right, caught: right,
        iVotedRight: right, ballots: [], tie: false, scores: o.scores
      };
      o.phase = 'reveal';
      broadcast(room);
      return json(res, 200, { ok: true, phase: o.phase, right: right });
    });
  }

  if (req.method === 'POST' && p === '/api/odd/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'odd') return json(res, 400, { error: 'not an odd one out room' });
      if (oddRoom(room).gameOver) return json(res, 400, { error: 'the match is over' });
      oddDeal(room);
      broadcast(room);
      return json(res, 200, { ok: true, round: oddRoom(room).round });
    });
  }

function ccDoPlay(room, meId, cardId, wantColour) {
      const g = ccRoom(room);
      g.stackOn = !!room.ccStack;
      if (g.phase !== 'play') return { error: 'the game is over' };
      const ids = room.players.map(function (x) { return x.id; });
      if (g.order[g.turn] !== meId) return { error: 'not your turn' };
      const hand = g.hands[meId] || [];
      const at = hand.findIndex(function (c) { return c.id === String(cardId || ''); });
      if (at < 0) return { error: 'that card is not in your hand' };
      const card = hand[at];
      if (!ccPlayable(card, g, hand)) return { error: 'that card does not fit the pile' };
      let colour = card.c;
      if (card.c === 'wild') {
        const want = String(wantColour || '').toLowerCase();
        if (CC_COLOURS.indexOf(want) === -1) return { error: 'pick a colour' };
        colour = want;
      }
      hand.splice(at, 1);
      g.hands[meId] = hand;
      g.discard.push(card);
      g.colour = colour;
      // what was already on the pile, before this card adds to it
      const pileIn = g.pending || 0;
      g.pending = 0; g.pendingKind = null;
      const next = function (step) { g.turn = (g.turn + g.dir * step + g.order.length * 4) % g.order.length; };
      const victim = function (step) { return g.order[(g.turn + g.dir * step + g.order.length * 4) % g.order.length]; };
      if (card.v === 'skip') { g.turn = g.turn; g.turn = (g.turn + g.dir * 2 + g.order.length * 4) % g.order.length; }
      else if (card.v === 'rev') { g.dir = -g.dir; if (g.order.length === 2) g.turn = (g.turn + 2 + g.order.length * 4) % g.order.length; else next(1); }
      else if (card.v === 'draw2') {
        const v = victim(1);
        if (g.stackOn) {
          // the pile is a question now: it goes to the next player to answer, it does not skip them
          g.pending = pileIn + 2;
          g.pendingKind = 'draw2';
          next(1);
        } else {
          g.hands[v] = (g.hands[v] || []).concat(ccDraw(g, 2));
          g.turn = (g.turn + g.dir * 2 + g.order.length * 4) % g.order.length;
        }
      }
      else if (card.v === 'wild4') {
        const v = victim(1);
        if (g.stackOn) {
          // a wild four answers anything on the pile, and adds its own four
          g.pending = pileIn + 4;
          g.pendingKind = 'wild4';
          next(1);
        } else {
          g.hands[v] = (g.hands[v] || []).concat(ccDraw(g, 4));
          g.turn = (g.turn + g.dir * 2 + g.order.length * 4) % g.order.length;
        }
      }
      else next(1);
      // going out needs the last-card call
      if ((g.hands[meId] || []).length === 0) {
        if (g.called[meId]) {
          // numbers face value, actions 20, wilds 50: the round is what the others still hold
          let round = 0;
          g.order.forEach(function (id) {
            if (id === meId) return;
            (g.hands[id] || []).forEach(function (c) {
              if (c.c === 'wild') round += 50;
              else if (/^[0-9]$/.test(c.v)) round += Number(c.v);
              else round += 20;
            });
          });
          g.scores = g.scores || {};
          g.order.forEach(function (id) {
            if (id === meId) return;
            let n = 0;
            (g.hands[id] || []).forEach(function (c) {
              if (c.c === 'wild') n += 50;
              else if (/^[0-9]$/.test(c.v)) n += Number(c.v);
              else n += 20;
            });
            g.scores[id] = (g.scores[id] || 0) + n;
          });
          g.rounds = (g.rounds || 0) + 1;
          g.lastRound = { winner: meId, points: 0, rounds: g.rounds };
          const reached = g.order.some(function (id) { return (g.scores[id] || 0) >= CC_TARGET; });
          if (reached) {
            // someone is at the target: the game is over and the lowest total wins it
            let best = g.order[0], bestPts = Infinity;
            g.order.forEach(function (id) {
              const pts = g.scores[id] || 0;
              if (pts < bestPts) { bestPts = pts; best = id; }
            });
            g.phase = 'over';
            g.winner = best;
            g.target = CC_TARGET;
            g.finalScores = Object.assign({}, g.scores);
            g.log = [{ t: 'round', by: ccName(room, meId), points: round }, { t: 'end', winner: ccName(room, best) }];
          } else {
            const keep = Object.assign({}, g.scores);
            const rounds = g.rounds;
            ccStart(room);
            room.cc.scores = keep;
            room.cc.rounds = rounds;
            room.cc.log = [{ t: 'round', by: ccName(room, meId), points: round }];
          }
        } else { g.hands[meId] = ccDraw(g, 2); g.called[meId] = false; }
      }

  return { ok: true, won: g.phase === 'over' };
}
function ccAuto(room) {
  const g = ccRoom(room);
  g.stackOn = !!room.ccStack;
  if (g.phase !== 'play' || !g.turnEnds || Date.now() < g.turnEnds) return false;
  const meId = g.order[g.turn];
  if (!meId) return false;
  const hand = g.hands[meId] || [];
  // the clock plays their card, so it says the call for them: running out of time must not
  // cost them the two-card penalty as well as the turn
  if (hand.length === 2) g.called[meId] = true;
  const card = hand.filter(function (c) { return ccPlayable(c, g, hand); })[0];
  let did = '';
  if (card) {
    let colour = card.c;
    if (card.c === 'wild') {
      const tally = {};
      hand.forEach(function (c) { if (c.c !== 'wild') tally[c.c] = (tally[c.c] || 0) + 1; });
      const best = Object.keys(tally).sort(function (a, b) { return tally[b] - tally[a]; })[0];
      colour = best || CC_COLOURS[0];
    }
    const r = ccDoPlay(room, meId, card.id, colour);
    if (!r.error) did = 'played';
  }
  if (!did) {
    if (g.stackOn && g.pending > 0) {
      const pile = g.pending;
      g.hands[meId] = (g.hands[meId] || []).concat(ccDraw(g, pile));
      g.pending = 0; g.pendingKind = null;
    } else {
      g.hands[meId] = (g.hands[meId] || []).concat(ccDraw(g, 1));
    }
    g.turn = (g.turn + g.dir + g.order.length * 4) % g.order.length;
    did = 'drew and passed';
  }
  const gg = ccRoom(room);
  gg.log = (gg.log || []).concat([{ t: Date.now(), by: ccName(room, meId), auto: did }]);
  gg.turnKey = String(gg.turn) + ':' + (gg.discard ? gg.discard.length : 0) + ':' + String(gg.phase);
  gg.turnEnds = Date.now() + (gg.turnMs || 30000);
  return true;
}
setInterval(function () {
  try {
    rooms.forEach(function (room) {
      if (room.game !== 'cc' || !room.started) return;
      const g = room.cc;
      if (!g || g.phase !== 'play') return;
      const tkey = String(g.turn) + ':' + (g.discard ? g.discard.length : 0) + ':' + String(g.phase);
      if (tkey !== g.turnKey) { g.turnKey = tkey; g.turnEnds = Date.now() + (g.turnMs || 30000); return; }
      if (ccAuto(room)) broadcast(room);
    });
  } catch (e) {}
}, 1000);
  if (req.method === 'POST' && p === '/api/card/play') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'cc') return json(res, 400, { error: 'not a card room' });
      const r = ccDoPlay(room, me.id, b.cardId, b.colour);
      if (r.error) return json(res, 400, { error: r.error });
      broadcast(room);
      return json(res, 200, { ok: true, won: !!r.won });
    });
  }

  if (req.method === 'POST' && p === '/api/card/stack') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'cc') return json(res, 400, { error: 'not a card room' });
      // the mode is picked when the room is created and does not change inside it
      return json(res, 400, { error: 'the mode is chosen when the room is created' });
    });
  }

  if (req.method === 'POST' && p === '/api/card/draw') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'cc') return json(res, 400, { error: 'not a card room' });
      const g = ccRoom(room);
      if (g.phase !== 'play') return json(res, 400, { error: 'the game is over' });
      if (g.order[g.turn] !== me.id) return json(res, 403, { error: 'not your turn' });
      if (g.stackOn && g.pending > 0) {
        // nobody answered the pile: you take it and the turn is gone
        const pile = g.pending;
        g.hands[me.id] = (g.hands[me.id] || []).concat(ccDraw(g, pile));
        g.pending = 0; g.pendingKind = null;
        g.turn = (g.turn + g.dir + g.order.length * 4) % g.order.length;
        broadcast(room);
        return json(res, 200, { ok: true, pile: pile, turnEnded: true });
      }
      const got = ccDraw(g, 1);
      g.hands[me.id] = (g.hands[me.id] || []).concat(got);
      const drawn = got[0];
      const playable = drawn && ccPlayable(drawn, g, g.hands[me.id] || []);
      if (!playable) g.turn = (g.turn + g.dir + g.order.length * 4) % g.order.length;
      broadcast(room);
      return json(res, 200, { ok: true, drew: drawn ? { c: drawn.c, v: drawn.v } : null, playable: !!playable, turnEnded: !playable });
    });
  }

  if (req.method === 'POST' && p === '/api/card/call') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'cc') return json(res, 400, { error: 'not a card room' });
      const g = ccRoom(room);
      const n = (g.hands[me.id] || []).length;
      if (n !== 2) return json(res, 400, { error: 'you can only call on your last two cards' });
      g.called[me.id] = true;
      broadcast(room);
      return json(res, 200, { ok: true, called: true });
    });
  }

  if (req.method === 'POST' && p === '/api/card/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'cc') return json(res, 400, { error: 'not a card room' });
      ccStart(room);
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/ludo/roll') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'ludo') return json(res, 400, { error: 'not a ludo room' });
      const g = ludoRoom(room);
      const seats = ludoSeats(room);
      if (g.phase === 'over') return json(res, 400, { error: 'the game is over' });
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      if (g.phase !== 'roll') return json(res, 400, { error: 'move a token first' });
      // Jawaker plays Ludo with one die
      const l1 = 1 + Math.floor(Math.random() * 6);
      g.dice = l1;
      g.dice2 = [l1];
      g.diceLeft = [l1];
      g.startedAt = g.startedAt || Date.now();
      const rolled = l1;
      const faces = [l1];
      const sixNow = l1 === 6;
      // three sixes in a row and the turn is gone
      g.sixes = l1 === 6 ? (g.sixes || 0) + 1 : 0;
      if (g.sixes >= 3) {
        ludoNext(room);
        broadcast(room);
        return json(res, 200, { ok: true, dice: rolled, dice2: faces, forfeit: true, six: sixNow });
      }
      if (!ludoAnyMove(g, seat, seats)) {
        // no move with a six keeps the roll: the extra turn is the six's reward, not the move's
        if (sixNow) {
          g.phase = 'roll';
          broadcast(room);
          return json(res, 200, { ok: true, dice: rolled, dice2: faces, skipped: true, six: true, extraRoll: true });
        }
        ludoNext(room);
        broadcast(room);
        return json(res, 200, { ok: true, dice: rolled, dice2: faces, skipped: true, six: sixNow });
      }
      g.phase = 'move';
      broadcast(room);
      return json(res, 200, { ok: true, dice: g.dice, dice2: faces });
    });
  }

  if (req.method === 'POST' && p === '/api/ludo/move') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'ludo') return json(res, 400, { error: 'not a ludo room' });
      const g = ludoRoom(room);
      const seats = ludoSeats(room);
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      if (g.phase !== 'move' || !g.dice) return json(res, 400, { error: 'roll first' });
      const i = Number(b.tokenIdx);
      if (!(i >= 0 && i < 4)) return json(res, 400, { error: 'no such token' });
      const from = seat.tokens[i];
      const left = ludoDiceLeft(g).slice();
      let use = null;
      if (from < 0) { if (left.indexOf(6) > -1) use = 6; }
      else {
        const fits = left.filter(function (d) { return from + d <= LUDO_FINISH && !ludoBlocked(g, seats, seat, from, from + d); }).sort(function (a, c) { return c - a; });
        const want = Number(b.steps);
        if (fits.length) use = (want && fits.indexOf(want) > -1) ? want : fits[0];
        else {
          const room2 = left.filter(function (d) { return from + d <= LUDO_FINISH; });
          if (room2.length) return json(res, 400, { error: 'blocked' });
        }
      }
      if (use === null) return json(res, 400, { error: 'that token cannot move' });
      left.splice(left.indexOf(use), 1);
      g.diceLeft = left;
      const to = from < 0 ? 0 : from + use;
      seat.tokens[i] = to;
      let captured = null;
      if (to <= 50) {
        const cell = (LUDO_START[seat.colour] + to) % 52;
        if (LUDO_SAFE.indexOf(cell) === -1) {
          seats.forEach(function (s) {
            if (s.pid === seat.pid) return;
            s.tokens = s.tokens.map(function (r) {
              if (r < 0 || r > 50) return r;
              const other = (LUDO_START[s.colour] + r) % 52;
              if (other === cell) { captured = { colour: s.colour, pid: s.pid, by: seat.pid, at: Date.now() }; return -1; }
              return r;
            });
          });
        }
      }
      if (captured) g.lastCapture = captured;
      const six = use === 6;
      const finishedAll = room.ludoQuick
        ? seat.tokens.some(function (r) { return r >= LUDO_FINISH; })
        : seat.tokens.every(function (r) { return r >= LUDO_FINISH; });
      if (finishedAll && !g.winner) {
        g.winner = seat.pid;
        g.order = [seat.pid].concat(seats.filter(function (s) { return s.pid !== seat.pid; }).sort(function (a, b) {
          return b.tokens.filter(function (r) { return r >= LUDO_FINISH; }).length - a.tokens.filter(function (r) { return r >= LUDO_FINISH; }).length;
        }).map(function (s) { return s.pid; }));
        g.phase = 'over';
        g.dice = null;
        g.dice2 = null;
        broadcast(room);
        return json(res, 200, { ok: true, won: true, captured: captured });
      }
      // a six earns another roll; eating a token is its own reward, with no bonus roll
      if (six) g.extraRoll = true;
      const again = six || !!g.extraRoll;
      if (left.length && ludoAnyMove(g, seat, seats)) { g.dice = left.reduce(function (a, c) { return a + c; }, 0); g.phase = 'move'; }
      else if (again) { g.dice = null; g.dice2 = null; g.diceLeft = []; g.extraRoll = false; g.phase = 'roll'; }
      else { ludoNext(room); }
      broadcast(room);
      return json(res, 200, { ok: true, captured: captured, six: six });
    });
  }

  if (req.method === 'POST' && p === '/api/ludo/quick') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'ludo') return json(res, 400, { error: 'not a ludo room' });
      if (room.host !== me.id) return json(res, 403, { error: 'only the host can change this' });
      room.ludoQuick = !!b.on;
      room.ludo = ludoInit();
      ludoSeats(room);
      ludoQuickSetup(room);
      broadcast(room);
      return json(res, 200, { ok: true, quick: room.ludoQuick });
    });
  }

  if (req.method === 'POST' && p === '/api/ludo/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'ludo') return json(res, 400, { error: 'not a ludo room' });
      room.ludo = ludoInit();
      ludoSeats(room);
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/sl/roll') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'sl') return json(res, 400, { error: 'not a snakes and ladders room' });
      const g = slRoom(room);
      const seats = slSeats(room);
      if (g.phase === 'over') return json(res, 400, { error: 'the game is over' });
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      if (!g.orderReady) { slOrderRoll(room); broadcast(room); return json(res, 200, { ok: true, order: true, rolls: g.rolls }); }
      // one die, and you never stand still at the top: overshooting bounces you back
      const s1 = 1 + Math.floor(Math.random() * 6);
      let dice = s1;
      if (g.mult[seat.pid]) { dice = s1 * 2; g.mult[seat.pid] = false; }
      if (g.adv[seat.pid]) { dice = g.adv[seat.pid]; g.adv[seat.pid] = 0; }
      const backwards = !!g.reverse[seat.pid];
      if (backwards) g.reverse[seat.pid] = false;
      const laddersFrozen = !!g.blizzard[seat.pid];
      if (laddersFrozen) g.blizzard[seat.pid] = false;
      g.dice = dice;
      g.dice2 = [s1];
      g.startedAt = g.startedAt || Date.now();
      let pos = seat.pos;
      let move = 'moved';
      if (backwards) {
        pos = pos - dice;
        if (pos < 1) pos = 1 + (1 - pos);
        move = 'reverse';
      } else if (pos + dice > 100) { pos = 200 - (pos + dice); move = 'bounce'; }
      else pos = pos + dice;
      // ladders and snakes
      if (!backwards) {
        if (!laddersFrozen && pos < 100 && SL_LADDERS[pos]) { pos = SL_LADDERS[pos]; move = 'ladder'; }
        else if (pos < 100 && SL_SNAKES[pos]) {
          if (g.power[seat.pid] === 'shield') { g.power[seat.pid] = null; move = 'shield'; }
          else { pos = SL_SNAKES[pos]; move = 'snake'; }
        }
      }
      // obstacles
      if (SL_SPIKES.indexOf(pos) > -1) {
        if (g.power[seat.pid] === 'shield') { g.power[seat.pid] = null; move = 'shield'; }
        else { pos = Math.max(1, pos - 1); move = 'spike'; }
      } else if (SL_BOUNCERS.indexOf(pos) > -1) { pos = Math.min(100, pos + 1); move = 'bouncer'; }
      else if (SL_TRAPS.indexOf(pos) > -1) {
        if (g.power[seat.pid] === 'shield') { g.power[seat.pid] = null; move = 'shield'; }
        else { pos = slTrapTarget(pos); move = 'trap'; }
      }
      seat.pos = pos;
      // landing on a power-up square claims it, but only if your hands are empty
      let claimed = null;
      if (SL_POWER[pos] && !g.power[seat.pid]) { g.power[seat.pid] = SL_POWER[pos]; claimed = SL_POWER[pos]; }
      g.log.push({ pid: seat.pid, dice: dice, dice2: [s1], to: pos, move: move, claimed: claimed });
      if (pos >= 100 && !g.winner) {
        g.winner = seat.pid;
        g.order = [seat.pid].concat(seats.filter(function (x) { return x.pid !== seat.pid; }).sort(function (a, b) { return b.pos - a.pos; }).map(function (x) { return x.pid; }));
        g.phase = 'over';
        broadcast(room);
        return json(res, 200, { ok: true, dice: dice, dice2: [s1], won: true, pos: pos, move: move, claimed: claimed });
      }
      g.turn = (g.turn + 1) % seats.length;
      broadcast(room);
      return json(res, 200, { ok: true, dice: dice, dice2: [s1], pos: pos, move: move, claimed: claimed });
    });
  }

  if (req.method === 'POST' && p === '/api/sl/use') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'sl') return json(res, 400, { error: 'not a snakes and ladders room' });
      const g = slRoom(room);
      const seats = slSeats(room);
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      const held = g.power[me.id];
      if (!held) return json(res, 400, { error: 'you are not holding a power-up' });
      if (held === 'shield') return json(res, 400, { error: 'the shield works by itself' });
      if (held === 'switch') {
        const spots = seats.map(function (x) { return x.pos; });
        for (let i = spots.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = spots[i]; spots[i] = spots[j]; spots[j] = t; }
        seats.forEach(function (x, i) { x.pos = spots[i]; });
        g.log.push({ move: 'power', by: me.id, power: 'switch' });
      } else if (held === 'mult') { g.mult[me.id] = true; g.log.push({ move: 'power', by: me.id, power: 'mult' }); }
      else if (held === 'advance') {
        const steps = Math.max(1, Math.min(3, Number(b.steps) || 3));
        g.adv[me.id] = steps;
        g.log.push({ move: 'power', by: me.id, power: 'advance', steps: steps });
      } else if (held === 'red') {
        Object.keys(g.power).forEach(function (k) { g.power[k] = null; });
        g.mult = {}; g.adv = {};
        g.log.push({ move: 'power', by: me.id, power: 'red' });
      } else if (held === 'blizzard') { g.blizzard[me.id] = true; g.log.push({ move: 'power', by: me.id, power: 'blizzard' }); }
      else if (held === 'reverse') { g.reverse[me.id] = true; g.log.push({ move: 'power', by: me.id, power: 'reverse' }); }
      g.power[me.id] = null;
      broadcast(room);
      return json(res, 200, { ok: true, used: held });
    });
  }

  if (req.method === 'POST' && p === '/api/sl/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'sl') return json(res, 400, { error: 'not a snakes and ladders room' });
      room.sl = slInit();
      slSeats(room);
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/roll') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not a beyti room' });
      const g = propRoom(room);
      const seats = propSeats(room);
      if (g.phase === 'over') return json(res, 400, { error: 'the game is over' });
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      if (g.phase !== 'roll') return json(res, 400, { error: 'decide on the property first' });
      const out = propRoll(room);
      broadcast(room);
      return json(res, 200, { ok: true, dice: out ? out.dice : g.dice, dice2: g.dice2 || null, phase: g.phase, pending: g.pending });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/trade') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not this game' });
      const g = propRoom(room);
      if (g.winner) return json(res, 400, { error: 'the game is over' });
      let err = '';
      if (b.action === 'accept' || b.action === 'decline') err = propTradeAnswer(g, room, me.id, b.action === 'accept');
      else if (b.action === 'cancel') { if (g.trade && g.trade.from === me.id) { g.trade = null; } }
      else err = propTradeOffer(g, room, me.id, b);
      if (err) return json(res, 400, { error: err });
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/bankrupt') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not this game' });
      const g = propRoom(room);
      if (g.winner) return json(res, 400, { error: 'the game is over' });
      if (!g.debt || g.debt.pid !== me.id) return json(res, 400, { error: 'you owe nothing' });
      const err = propBankrupt(g, room, me.id);
      if (err) return json(res, 400, { error: err });
      broadcast(room);
      return json(res, 200, { ok: true, phase: g.phase });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/mortgage') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not this game' });
      const g = propRoom(room);
      if (g.winner) return json(res, 400, { error: 'the game is over' });
      const name = String(b.tile || '');
      const err = b.dir === 'unmortgage' ? propUnmortgage(g, room, me.id, name) : propMortgage(g, room, me.id, name);
      if (err) return json(res, 400, { error: err });
      if (g.debt && g.debt.pid === me.id) propSettle(g, room);
      broadcast(room);
      return json(res, 200, { ok: true, phase: g.phase });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/build') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not this game' });
      const g = propRoom(room);
      if (g.winner) return json(res, 400, { error: 'the game is over' });
      const name = String(b.tile || '');
      const err = b.dir === 'sell' ? propSell(g, room, me.id, name) : propBuild(g, room, me.id, name);
      if (err) return json(res, 400, { error: err });
      if (g.debt && g.debt.pid === me.id) propSettle(g, room);
      broadcast(room);
      return json(res, 200, { ok: true, phase: g.phase });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/haggle') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not a beyti room' });
      const g = propRoom(room);
      const seats = propSeats(room);
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      if (g.phase !== 'haggle' || !g.haggle) return json(res, 400, { error: 'no rent to settle' });
      const h = g.haggle;
      const owner = propSeatOf(g, h.to);
      let paid = h.rent, dice = 0;
      if (b.roll) {
        dice = 1 + Math.floor(Math.random() * 6);
        paid = dice >= 4 ? Math.round(h.rent / 2) : Math.round(h.rent * 1.5);
        propLog(g, h.name + ' haggled and rolled ' + dice + ': ' + paid + '.');
      } else {
        propLog(g, h.name + ' paid the ' + h.rent + ' rent at ' + h.tile + '.');
      }
      const paidNow = propCharge(g, room, seat, paid, h.to, 'rent');
      seat.haggleLap = seat.lap || 0;
      g.haggle = { rent: h.rent, to: h.to, toName: h.toName, tile: h.tile, name: h.name, paid: paid, dice: dice };
      if (paidNow === 'debt') { broadcast(room); return json(res, 200, { ok: true, dice: dice, paid: paid, phase: g.phase }); }
      propBust(g, room);
      propNext(g, room);
      broadcast(room);
      return json(res, 200, { ok: true, dice: dice, paid: paid });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/buy') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not a beyti room' });
      const g = propRoom(room);
      const seats = propSeats(room);
      if (g.phase !== 'buy' || g.pending === null) return json(res, 400, { error: 'nothing to buy' });
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      const tile = PROP_TILES[g.pending];
      if (!tile || !(tile.kind === 'p' || tile.kind === 'st' || tile.kind === 'ut')) return json(res, 400, { error: 'not a property' });
      if (g.owner[tile.name]) return json(res, 400, { error: 'already owned' });
      const price = g.pendPrice || tile.price;
      if (seat.cash < price) return json(res, 400, { error: 'not enough cash' });
      seat.cash -= price;
      g.owner[tile.name] = seat.pid;
      propLog(g, propNameOf(room, seat.pid) + ' bought ' + tile.name + ' for ' + price + '.');
      g.pendPrice = 0;
      if (seat.cash < 0) { seat.out = true; propRelease(g, seat.pid); }
      propNext(g, room);
      broadcast(room);
      return json(res, 200, { ok: true, bought: tile.name, phase: g.phase });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/pay') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not a beyti room' });
      const g = propRoom(room);
      const seats = propSeats(room);
      if (g.phase === 'over') return json(res, 400, { error: 'the game is over' });
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      if (!(seat.jail > 0)) return json(res, 400, { error: 'you are not in Roumieh' });
      if (seat.cash < PROP_JAIL_FEE) return json(res, 400, { error: 'not enough cash to pay' });
      seat.cash -= PROP_JAIL_FEE;
      seat.jail = 0;
      g.door = { mode: 'out', at: Date.now(), name: propNameOf(room, seat.pid) };
      propLog(g, propNameOf(room, seat.pid) + ' paid ' + PROP_JAIL_FEE + ' and left Roumieh.');
      propNext(g, room);
      broadcast(room);
      return json(res, 200, { ok: true, phase: g.phase });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/pass') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not a beyti room' });
      const g = propRoom(room);
      const seats = propSeats(room);
      if (g.phase !== 'buy' || g.pending === null) return json(res, 400, { error: 'nothing to decide' });
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      const tile = PROP_TILES[g.pending];
      propLog(g, propNameOf(room, seat.pid) + ' passed on ' + tile.name + '. The table can bid for it.');
      // the others get a shot at it: an auction, one bid each round until everyone else is out
      const bidders = g.seats.filter(function (x) { return !x.out && x.pid !== seat.pid && x.cash >= 10; });
      if (bidders.length) {
        g.phase = 'auction';
        g.auction = { tile: g.pending, name: tile.name, high: 0, by: null, byName: '', passed: [], order: bidders.map(function (x) { return x.pid; }), idx: 0, min: 10 };
        g.pending = null;
        broadcast(room);
        return json(res, 200, { ok: true, phase: 'auction' });
      }
      g.pending = null;
      propNext(g, room);
      broadcast(room);
      return json(res, 200, { ok: true, phase: g.phase });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/bid') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not a beyti room' });
      const g = propRoom(room);
      if (g.phase !== 'auction' || !g.auction) return json(res, 400, { error: 'nothing up for auction' });
      const a = g.auction;
      const seat = propSeatOf(g, me.id);
      if (!seat || seat.out) return json(res, 403, { error: 'not in the auction' });
      if (a.order[a.idx] !== me.id) return json(res, 403, { error: 'not your bid' });
      const pass = !!b.pass;
      if (pass) {
        a.passed.push(me.id);
        propLog(g, propNameOf(room, me.id) + ' is out of the bidding for ' + a.name + '.');
      } else {
        const amount = Math.max(0, Math.floor(Number(b.amount) || 0));
        const floor = Math.max(a.min, a.high + 10);
        if (amount < floor) return json(res, 400, { error: 'bid at least ' + floor });
        if (amount > seat.cash) return json(res, 400, { error: 'you do not have that much' });
        a.high = amount;
        a.by = me.id;
        a.byName = propNameOf(room, me.id);
        propLog(g, propNameOf(room, me.id) + ' bids ' + amount + ' for ' + a.name + '.');
      }
      // move to the next bidder who is still in
      let guard = 0;
      do { a.idx = (a.idx + 1) % Math.max(1, a.order.length); guard++; }
      while (guard < 12 && (a.passed.indexOf(a.order[a.idx]) > -1 || a.order[a.idx] === a.by));
      const live = a.order.filter(function (id) { return a.passed.indexOf(id) === -1 && id !== a.by; });
      if (!live.length) {
        if (a.by) {
          const winner = propSeatOf(g, a.by);
          if (winner && winner.cash >= a.high) {
            winner.cash -= a.high;
            g.owner[a.name] = winner.pid;
            propLog(g, a.byName + ' takes ' + a.name + ' for ' + a.high + '.');
          }
        } else {
          propLog(g, 'Nobody bid for ' + a.name + '. It stays empty.');
        }
        g.auction = null;
        g.phase = 'roll';
        propNext(g, room);
      }
      broadcast(room);
      return json(res, 200, { ok: true, phase: g.phase, high: a.high, by: a.byName });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/card') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not a beyti room' });
      const g = propRoom(room);
      const seats = propSeats(room);
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      if (!(seat.jail > 0)) return json(res, 400, { error: 'you are not in Roumieh' });
      if (!propUse(g, seat, 'cousin')) return json(res, 400, { error: 'you have no cousin at the station' });
      seat.jail = 0;
      g.door = { mode: 'out', at: Date.now(), name: propNameOf(room, me.id) };
      propLog(g, propNameOf(room, me.id) + ' called a cousin at the station and walked out of Roumieh.');
      g.phase = 'roll'; g.pending = null;
      broadcast(room);
      return json(res, 200, { ok: true, phase: g.phase });
    });
  }

  if (req.method === 'POST' && p === '/api/prop/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'prop') return json(res, 400, { error: 'not a beyti room' });
      room.prop = propInit();
      propSeats(room);
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/c4/drop') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'c4') return json(res, 400, { error: 'not a four in a row room' });
      const g = c4Room(room);
      const seats = c4Seats(room);
      if (g.phase === 'over') return json(res, 400, { error: 'the game is over' });
      const seat = seats[g.turn];
      if (!seat || seat.pid !== me.id) return json(res, 403, { error: 'not your turn' });
      const col = Number(b.col);
      if (!(col >= 0 && col < C4_COLS)) return json(res, 400, { error: 'no such column' });
      const row = c4Drop(g, col, seat.colour);
      if (row < 0) return json(res, 400, { error: 'that column is full' });
      g.log.push({ col: col, row: row, colour: seat.colour });
      const line = c4WinAt(g, row, col);
      if (line) { g.winner = seat.pid; g.line = line; g.phase = 'over'; broadcast(room); return json(res, 200, { ok: true, won: true }); }
      const full = g.board.every(function (r) { return r.every(function (c) { return !!c; }); });
      if (full) { g.phase = 'over'; broadcast(room); return json(res, 200, { ok: true, draw: true }); }
      g.turn = (g.turn + 1) % seats.length;
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/c4/next') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'c4') return json(res, 400, { error: 'not a four in a row room' });
      const seats = c4Seats(room);
      const colours = seats.map(function (s) { return s.colour; });
      room.c4 = c4Init();
      c4Seats(room);
      room.c4.seats = room.c4.seats.map(function (s, i) { return { pid: s.pid, colour: colours[i] || s.colour }; });
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/hang/mode') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'hang') return json(res, 400, { error: 'not a hangman room' });
      const want = b.mode === 'set' ? 'set' : 'race';
      room.hang = hangInit();
      room.hang.mode = want;
      if (want === 'race') hangSetup(room);
      broadcast(room);
      return json(res, 200, { ok: true, mode: want });
    });
  }

  if (req.method === 'POST' && p === '/api/hang/setword') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'hang') return json(res, 400, { error: 'not a hangman room' });
      // setting the word for one round is allowed in public rooms; only stored custom words are not
      const h = hangRoom(room);
      if (h.mode !== 'set') return json(res, 400, { error: 'not in set-the-word mode' });
      if (room.players.length < 2) return json(res, 400, { error: 'waiting for a second player' });
      if (h.setter && h.setter !== me.id) return json(res, 409, { error: 'your partner is already setting this one' });
      if (!h.setter && h.lastSetter === me.id && room.players.length >= 2) return json(res, 409, { error: 'you set the last one, your partner sets this one' });
      const word = hangNormAr(String(b.word || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]/g, ''));
      if (word.length < 3) return json(res, 400, { error: 'at least three letters' });
      if (word.length > 20) return json(res, 400, { error: 'twenty letters at most' });
      const ids = room.players.map(function (p) { return p.id; });
      const guesser = ids.filter(function (i) { return i !== me.id; })[0];
      h.setter = me.id;
      h.lastSetter = me.id;
      h.words = {}; h.cats = {}; h.guessed = {}; h.wrong = {};
      h.words[guesser] = word;
      h.hint = String(b.hint || '').slice(0, 60);
      h.cats[guesser] = h.hint;
      h.done = false; h.winner = null;
      h.startedAt = h.startedAt || Date.now();
      broadcast(room);
      return json(res, 200, { ok: true, guesser: guesser });
    });
  }

  if (req.method === 'POST' && p === '/api/hang/guess') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'hang') return json(res, 400, { error: 'not a hangman room' });
      if (!room.started) return json(res, 400, { error: 'not started' });
      hangSetup(room);
      const h = hangRoom(room);
      if (h.mode === 'set' && h.setter === me.id) return json(res, 400, { error: 'you set this word' });
      if (h.mode === 'set' && !h.words[me.id]) return json(res, 400, { error: 'waiting for the word' });
      if (h.done) return json(res, 400, { error: 'game over' });
      const raw = hangNormAr(String(b.letter || '').toLowerCase().trim());
      const g = h.guessed[me.id] = h.guessed[me.id] || [];
      const bad = h.wrong[me.id] = h.wrong[me.id] || [];
      const word = h.words[me.id] || '';
      // a whole word typed in is a word guess: right and you are done, wrong and it costs a miss
      if (raw.length > 1) {
        const flat = function (x) { return String(x || '').replace(/[^a-z\u0600-\u06FF]/g, ''); };
        const mark = '=' + raw;
        if (bad.indexOf(mark) > -1) return json(res, 400, { error: 'already tried' });
        if (flat(word) === flat(raw)) { h.done = true; h.winner = me.id; broadcast(room); return json(res, 200, { ok: true, hit: true, word: true }); }
        bad.push(mark);
        if (bad.length >= 6) { h.done = true; h.winner = room.players.filter(function (p) { return p.id !== me.id; }).map(function (p) { return p.id; })[0] || null; }
        broadcast(room);
        return json(res, 200, { ok: true, hit: false, word: true });
      }
      // letters only: no digits, and nothing but a single letter counts as a letter guess
      if (!/^[a-z0-9]$/.test(raw) && !/^[\u0600-\u06FF]$/.test(raw)) return json(res, 400, { error: 'a letter, a number, or the whole word' });
      const letter = raw;
      if (g.indexOf(letter) > -1 || bad.indexOf(letter) > -1) return json(res, 400, { error: 'already tried' });
      if (word.indexOf(letter) > -1) g.push(letter); else bad.push(letter);
      if (hangSolved(h, me.id)) { h.done = true; h.winner = me.id; }
      else if (bad.length >= 6) { h.done = true; h.winner = room.players.filter(function (p) { return p.id !== me.id; }).map(function (p) { return p.id; })[0] || null; }
      broadcast(room);
      return json(res, 200, { ok: true, hit: word.indexOf(letter) > -1 });
    });
  }

  if (req.method === 'POST' && p === '/api/hang/reset') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'hang') return json(res, 400, { error: 'not a hangman room' });
      const prev = hangRoom(room);
      const keepMode = prev.mode === 'set' ? 'set' : 'race';
      const prevSetter = prev.setter || prev.lastSetter || null;
      room.hang = hangInit();
      room.hang.mode = keepMode;
      room.hang.lastSetter = keepMode === 'set' ? prevSetter : null;
      if (keepMode === 'race') hangSetup(room);
      broadcast(room);
      return json(res, 200, { ok: true, mode: keepMode });
    });
  }

  if (req.method === 'POST' && p === '/api/escape/begin') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'escape') return json(res, 400, { error: 'not an escape room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (!room.started) return json(res, 400, { error: 'not started' });
      const e = escRoom(room);
      const role = escRole(room, me.id);
      if (!role) return json(res, 403, { error: 'not in room' });
      if (e.wonAt || e.lostAt) return json(res, 200, { ok: true, already: true });
      if (!e.begin) e.begin = { keeper: false, visitor: false };
      e.begin[role] = true;
      if (!e.startedAt && e.begin.keeper && e.begin.visitor) {
        e.startedAt = Date.now();
        escScheduleEnd(room);
      }
      broadcast(room);
      return json(res, 200, { ok: true, started: !!e.startedAt });
    });
  }

  if (req.method === 'POST' && p === '/api/escape/unlock') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'escape') return json(res, 400, { error: 'not an escape room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (!room.started) return json(res, 400, { error: 'not started' });
      const e = escRoom(room);
      if (e.wonAt) return json(res, 200, { ok: true, already: true });
      if (e.lostAt || (escDeadline(room) && Date.now() >= escDeadline(room))) return json(res, 400, { error: 'out of time' });
      const ch = chapterOf(e.chapter);
      const st = ch.stations.find(function (s) { return s.id === String(b.station || ''); });
      if (!st) return json(res, 400, { error: 'no such lock' });
      if (e.solved.indexOf(st.id) > -1) return json(res, 200, { ok: true, already: true });
      const escNorm = function (x) { return String(x || '').toUpperCase().replace(/[^\p{L}\p{N}]/gu, ''); };
      const given = escNorm(b.answer);
      // a lock can hold more than one spelling of its answer: the radio's clue is written in
      // English and names TIDE, while the stored word is the Arabic one
      const accepted = [st.answer].concat(st.alt || []).map(escNorm);
      if (accepted.indexOf(given) === -1) {
        e.wrong = (e.wrong || 0) + 1;
        e.tries = e.tries || {};
        e.tries[st.id] = (e.tries[st.id] || 0) + 1;
        const n2 = e.tries[st.id];
        broadcast(room);
        const arRoom = roomIsAr(room);
        const msg = n2 >= 3
          ? (arRoom ? 'لسا مو هو.' : 'Still not it.')
          : (n2 === 2
            ? (arRoom ? 'مو هو.' : 'Not it.')
            : (arRoom ? 'مو هو. رجّع شوف شو انعطى للتنين.' : 'Not it. Look again at what you were both given.'));
        return json(res, 200, {
          ok: false,
          tries: n2,
          error: msg,
          hint: n2 >= 2 ? ((arRoom ? st.hintAr : st.hint) || st.hint || '') : ''
        });
      }
      e.solved.push(st.id);
      // a pair that skipped Begin can still open locks and win. The clock starts on the first
      // one, so the chapter is timed from the moment they actually started solving, and the
      // end screen's spare figure is a real number instead of the untouched 15 minutes.
      if (!e.startedAt) { e.startedAt = Date.now(); escScheduleEnd(room); }
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/escape/next-chapter') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'escape') return json(res, 400, { error: 'not an escape room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const e = escRoom(room);
      if (!e.wonAt) return json(res, 400, { error: 'this chapter is not finished' });
      const at = CHAPTER_ORDER.indexOf(chapterOf(e.chapter).id);
      if (at < 0 || at >= CHAPTER_ORDER.length - 1) return json(res, 200, { ok: true, done: true });
      if (room.escTimer) { clearTimeout(room.escTimer); room.escTimer = null; }
      // the same room, the same two players, the next chapter from its first second
      room.esc = escInit(CHAPTER_ORDER[at + 1]);
      broadcast(room);
      return json(res, 200, { ok: true, chapter: CHAPTER_ORDER[at + 1] });
    });
  }

  if (req.method === 'POST' && p === '/api/escape/finale') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'escape') return json(res, 400, { error: 'not an escape room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (!room.started) return json(res, 400, { error: 'not started' });
      const e = escRoom(room);
      const ch = chapterOf(e.chapter);
      const f = ch.finale;
      if (e.wonAt) return json(res, 200, { ok: true, already: true, won: true });
      if (e.lostAt || (escDeadline(room) && Date.now() >= escDeadline(room))) return json(res, 400, { error: 'out of time' });
      if (e.solved.length < ch.stations.length) return json(res, 400, { error: 'the last lock is still shut' });
      const role = escRole(room, me.id);
      const other = role === 'keeper' ? 'visitor' : 'keeper';

      if (f.type === 'sequence') {
        const want = f.seq[role] || [];
        if (e.ready[role]) return json(res, 200, { ok: true, already: true });
        const color = String(b.color || '').toLowerCase();
        if (color !== want[e.pressed[role].length]) {
          e.pressed[role] = [];
          e.wrong = (e.wrong || 0) + 1;
          broadcast(room);
          return json(res, 200, { ok: false, error: 'the switch springs back' });
        }
        e.pressed[role].push(color);
        if (e.pressed[role].length === want.length) {
          e.ready[role] = true;
          if (e.ready.keeper && e.ready.visitor) escWin(room);
        }
        broadcast(room);
        return json(res, 200, { ok: true, pressed: e.pressed[role].slice(), ready: !!e.ready[role], won: !!e.wonAt });
      }

      if (f.type === 'together') {
        const now = Date.now();
        const mine = e.valve[role] || 0;
        const theirs = e.valve[other] || 0;
        if (mine && now - mine <= f.window) return json(res, 200, { ok: true, waiting: true });
        if (theirs && now - theirs <= f.window) {
          e.valve = { keeper: 0, visitor: 0 };
          escWin(room);
          broadcast(room);
          return json(res, 200, { ok: true, won: true });
        }
        if (theirs) { e.valve = { keeper: 0, visitor: 0 }; e.wrong = (e.wrong || 0) + 1; }
        e.valve[role] = now;
        broadcast(room);
        return json(res, 200, { ok: true, holding: true, window: f.window });
      }

      // code: each side holds half, both enter the whole thing
      const given = String(b.code === undefined ? b.answer : b.code).toUpperCase().replace(/[^\p{L}\p{N}]/gu, '');
      if (given !== f.answer) {
        e.wrong = (e.wrong || 0) + 1;
        broadcast(room);
        return json(res, 200, { ok: false, error: 'the dials spin back' });
      }
      e.code[role] = true;
      if (e.code.keeper && e.code.visitor) escWin(room);
      broadcast(room);
      return json(res, 200, { ok: true, mine: true, partner: !!e.code[other], won: !!e.wonAt });
    });
  }

  if (req.method === 'POST' && p === '/api/decks') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game === 'tod') return json(res, 400, { error: 'this room plays truth or dare' });
      let want = (Array.isArray(b.decks) ? b.decks : []).filter(function (d) { return DECKS.indexOf(d) > -1; });
      if (!room.mature) want = want.filter(function (d) { return d !== 'spicy'; });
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

  if (req.method === 'POST' && p === '/api/category') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'nhie') return json(res, 400, { error: 'this room is not playing never have i ever' });
      room.category = CATEGORIES[b.category] ? b.category : 'popular';
      if (room.category === 'teens') room.mature = false;
      nhieRebuild(room);
      broadcast(room);
      saveRooms();
      return json(res, 200, { ok: true, category: room.category, total: room.deck.length });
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
      // a public room is strangers: the first card from a player the host has not approved yet
      // waits for the host. Once approved, that player's cards go straight in. Private rooms as before.
      if (room.public) {
        room.customOk = room.customOk || {};
        if (!room.customOk[me.id]) {
          room.pendingCustom = room.pendingCustom || [];
          if (room.pendingCustom.length >= 8) return json(res, 400, { error: 'the host has cards waiting' });
          const item = { id: 'pcu' + Date.now() + Math.floor(Math.random() * 1000), text: text,
            kind: room.game === 'tod' ? (b.kind === 'dare' ? 'dare' : 'truth') : 'nhie',
            by: me.name || '', byId: me.id, at: Date.now() };
          room.pendingCustom.push(item);
          broadcast(room);
          return json(res, 200, { ok: true, pending: true, id: item.id });
        }
      }
      if (room.game === 'tod') {
        const kind = b.kind === 'dare' ? 'dare' : 'truth';
        if (!room.piles) room.piles = { truth: [], dare: [] };
        if (!room.piles[kind]) room.piles[kind] = [];
        room.piles[kind].unshift({ text: text, by: me.name, byId: me.id });
        room.custom = room.custom || [];
        room.custom.push({ text: text, by: me.name, kind: kind, byId: me.id });
        broadcast(room);
        return json(res, 200, { ok: true, kind: kind, total: room.piles.truth.length + room.piles.dare.length });
      }
      insertCustomNext(room, text, me.name, me.id);
      broadcast(room);
      return json(res, 200, { ok: true, total: room.deck.length, position: Math.min((Number(room.index) || 0) + 1, room.deck.length) });
    });
  }

  if (req.method === 'POST' && p === '/api/custom/review') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.host !== me.id) return json(res, 403, { error: 'only the host decides' });
      const list = room.pendingCustom || [];
      const at = list.findIndex(function (x) { return x.id === String(b.id || ''); });
      if (at < 0) return json(res, 404, { error: 'that card is gone' });
      const item = list.splice(at, 1)[0];
      if (b.ok) {
        room.customOk = room.customOk || {};
        room.customOk[item.byId] = true;
        if (room.game === 'tod') {
          if (!room.piles) room.piles = { truth: [], dare: [] };
          const kind = item.kind === 'dare' ? 'dare' : 'truth';
          if (!room.piles[kind]) room.piles[kind] = [];
          room.piles[kind].unshift({ text: item.text, by: item.by, byId: item.byId });
          room.custom = room.custom || [];
          room.custom.push({ text: item.text, by: item.by, kind: kind, byId: item.byId });
        } else {
          insertCustomNext(room, item.text, item.by, item.byId);
        }
      }
      broadcast(room);
      return json(res, 200, { ok: true, approved: !!b.ok });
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

  // the host can call the end of a game that has run long enough, which is what puts the room on the final result
  if (req.method === 'POST' && p === '/api/nhie/end') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'nhie') return json(res, 400, { error: 'not this game' });
      if (room.host !== me.id) return json(res, 403, { error: 'only the host can end the game' });
      room.index = (room.deck || []).length;
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/restart') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game === 'escape') {
        if (room.escTimer) { clearTimeout(room.escTimer); room.escTimer = null; }
        const keepChapter = escRoom(room).chapter;
        room.esc = escInit(keepChapter);
        broadcast(room);
        return json(res, 200, { ok: true });
      }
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


  // ---- watch together --------------------------------------------------
  if (req.method === 'POST' && p === '/api/watch/set') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'watch') return json(res, 400, { error: 'not a watch room' });
      const video = watchVideoId(b.video || b.url || '');
      if (!video) {
        // the same field takes a direct file link: mp4 or webm in our own element, or an HLS playlist
        return watchDirectProbe(b.direct || b.video || b.url || '', function (info) {
          if (info.error) return json(res, 400, { error: info.error });
          const wd = watchRoom(room);
          wd.link = null;
          wd.local = null;
          wd.video = '';
          wd.title = info.name || 'Video';
          wd.channel = '';
          wd.dur = 0;
          wd.playing = false;
          wd.state = 'PAUSED';
          wd.startAt = 0;
          wd.at = 0;
          wd.atMs = Date.now();
          wd.anchorPos = 0;
          wd.anchorAt = wd.atMs;
          wd.mediaTime = 0;
          wd.rev = (wd.rev || 0) + 1;
          wd.seq = (wd.seq || 0) + 1;
          wd.by = me.id;
          wd.byName = me.name || '';
          wd.direct = { url: info.url, kind: info.kind, type: info.type, name: info.name || 'Video', pid: me.id, byName: me.name || '' };
          wd.queue = [];
          broadcast(room);
          return json(res, 200, { ok: true, direct: info.url, kind: info.kind, name: wd.direct.name });
        });
      }
      watchSetVideo(room, me, video, b.title, b.t);
      const wset = watchRoom(room);
      wset.channel = watchTitleClean(b.channel);
      wset.dur = Math.max(0, Math.min(36000, Number(b.dur) || 0));
      broadcast(room);
      return json(res, 200, { ok: true, video: video });
    });
  }

  if (req.method === 'POST' && p === '/api/watch/embed') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'watch') return json(res, 400, { error: 'not a watch room' });
      const w = watchRoom(room);
      if (b.open) {
        if (!w.link || !w.link.url) return json(res, 400, { error: 'nothing to open' });
        w.link.openAt = Date.now();
        broadcast(room);
        return json(res, 200, { ok: true, url: w.link.url });
      }
      const raw = String(b.url || '').trim().slice(0, 600);
      if (!/^https?:\/\//i.test(raw)) return json(res, 400, { error: 'That is not a link.' });
      w.link = { url: raw, title: watchTitleClean(b.title), byName: me.name || '', at: Date.now(), openAt: 0 };
      w.video = '';
      w.title = watchTitleClean(b.title);
      w.playing = false;
      w.at = 0;
      w.atMs = Date.now();
      w.seq = (w.seq || 0) + 1;
      broadcast(room);
      return json(res, 200, { ok: true, url: raw });
    });
  }

  if (req.method === 'POST' && p === '/api/watch/search') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'watch') return json(res, 400, { error: 'not a watch room' });
      const q = String(b.q || '').trim().slice(0, 120);
      if (!q) return json(res, 400, { error: 'Type something to search.' });
      ytSearch(q, function (err, items) {
        if (err) return json(res, 200, { ok: false, error: 'search failed' });
        const w = watchRoom(room);
        w.search = { q: q, items: items, byName: me.name || '' };
        broadcast(room);
        return json(res, 200, { ok: true, items: items });
      });
    });
  }

  if ((req.method === 'GET' || req.method === 'POST') && p === '/api/watch/ping') {
    return json(res, 200, { ts: Date.now() });
  }

  if (req.method === 'POST' && p === '/api/watch/sync') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'watch') return json(res, 400, { error: 'not a watch room' });
      const w = watchRoom(room);
      // a room driven by the browser extension has no YouTube video of its own;
      // its page-driven sync must still be accepted
      if (!w.video && !w.direct && !b.page) return json(res, 400, { error: 'no video' });
      // a beat is the host's own second, not a command: it moves the timeline's anchor and nothing
      // re-applies, so a host that buffered pulls the room back to where it actually is
      // a beat, and a play or a pause from our own transport, come in here: the room's state is
      // written from the tap itself, never derived from a player event. YouTube can drop from
      // buffering straight to paused without ever firing playing, and then a tap would be lost.
      const tnow = Date.now();
      const reason = String(b.reason || '');
      // the phone that holds the direct file reports its length once, so the room's scrubber and
      // time readout have a real end instead of 0:00. It is not a command: no new revision.
      if (reason === 'dur') {
        if (w.direct && Number(b.dur) > 0) w.dur = Math.max(0, Math.min(86400, Number(b.dur)));
        broadcast(room);
        return json(res, 200, { ok: true, dur: w.dur || 0 });
      }
      if (reason === 'beat' || reason === 'play' || reason === 'pause') {
        if (room.host !== me.id && String(w.mode || 'host') !== 'everyone') {
          return json(res, 200, { ok: false, error: 'not host' });
        }
        const bt = Math.max(0, Math.min(86400, Number(b.mediaTime != null ? b.mediaTime : b.t) || 0));
        w.anchorPos = bt;
        w.mediaTime = bt;
        w.at = bt;
        w.by = me.id;
        w.byName = me.name || '';
        w.reason = reason;
        if (reason === 'pause') {
          w.anchorAt = tnow;
          w.state = 'PAUSED';
          w.playing = false;
          w.startAt = 0;
        } else if (reason === 'play') {
          // play from the tap: the timeline starts now, and the phones line up on it
          w.anchorAt = tnow + 700;
          w.state = 'PLAYING';
          w.playing = true;
          w.startAt = tnow + 700;
        } else {
          w.anchorAt = tnow;
          w.state = 'PLAYING';
          w.playing = true;
          w.startAt = 0;
        }
        w.atMs = tnow;
        w.seq = (w.seq || 0) + 1;
        w.rev = (w.rev || 0) + 1;
        broadcast(room);
        return json(res, 200, { ok: true, rev: w.rev, state: w.state, startAt: w.startAt || 0 });
      }
      // the host publishes its own player's second, stamped with the server's clock at receipt.
      // every phone then works out the same target from this one timeline.
      var mt = Number(b.mediaTime != null ? b.mediaTime : b.t);
      w.mediaTime = Math.max(0, Math.min(86400, isFinite(mt) ? mt : 0));
      w.playing = (String(b.reason || '') === 'stall') ? false : !!b.playing;
      w.at = w.mediaTime;
      w.atMs = Date.now();
      w.reason = String(b.reason || '');
      // a play or a seek asks the room to line up: everyone reports ready, then one start instant
      if (w.playing && (w.reason === 'play' || w.reason === 'seek' || w.reason === 'video')) {
        w.startAt = 0; w.ready = {}; w.waitSince = 0;
        setTimeout(function () { watchStartSoon(room); }, 0);
      } else {
        w.startAt = 0;
      }
      // a heartbeat refreshes the timeline but is not a command: no new seq, nothing re-applies
      if (String(b.reason || '') !== 'beat') w.seq = (w.seq || 0) + 1;
      w.by = me.id;
      w.byName = me.name || '';
      broadcast(room);
      return json(res, 200, { ok: true, seq: w.seq, atMs: w.atMs, startAt: w.startAt });
    });
  }

  if (req.method === 'POST' && p === '/api/watch/cmd') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'watch') return json(res, 400, { error: 'not a watch room' });
      const w = watchRoom(room);
      // a command based on a stale revision is dropped: a double tap cannot apply twice
      if (b.baseRev !== undefined && Number(b.baseRev) !== (w.rev || 0)) {
        return json(res, 200, { ok: false, stale: true, rev: w.rev || 0 });
      }
      if (!watchCmdAllowed(room, me, String(b.type || ''))) return json(res, 403, { error: 'only the host can do that' });
      if (!watchCmdApply(room, me, b)) return json(res, 400, { error: 'unknown command' });
      broadcast(room);
      return json(res, 200, { ok: true, rev: w.rev, state: w.state, startAt: w.startAt || 0 });
    });
  }

  if (req.method === 'POST' && p === '/api/watch/mode') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.host !== me.id) return json(res, 403, { error: 'only the host can change this' });
      const w = watchRoom(room);
      w.mode = (String(b.mode || '') === 'everyone') ? 'everyone' : 'host';
      broadcast(room);
      return json(res, 200, { ok: true, mode: w.mode });
    });
  }

  if (req.method === 'POST' && p === '/api/watch/ready') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const w = watchRoom(room);
      w.ready = w.ready || {};
      w.ready[me.id] = Date.now();
      const live = room.players.filter(function (x) { return x.connected; });
      const allReady = live.length > 0 && live.every(function (x) { return w.ready[x.id]; });
      if (allReady && !w.startAt) { w.waitSince = 0; watchStart(room); }
      else broadcast(room);
      return json(res, 200, { ok: true, allReady: !!allReady, startAt: w.startAt || 0 });
    });
  }

  if (req.method === 'POST' && p === '/api/watch/stall') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const w = watchRoom(room);
      const kind = String(b.kind || '');
      if (kind === 'host') {
        // the host stopped advancing: the room stops with it, then re-runs the start
        if (w.playing) { w.playing = false; w.reason = 'stall'; w.startAt = 0; w.seq = (w.seq || 0) + 1; w.atMs = Date.now(); broadcast(room); }
        return json(res, 200, { ok: true, playing: false });
      }
      const behind = Number(b.behind) || 0;
      if (behind >= 1.5 && Date.now() - (w.roomWaitAt || 0) > 30000) {
        w.roomWaitAt = Date.now();
        w.playing = false; w.reason = 'stall'; w.startAt = 0; w.seq = (w.seq || 0) + 1; w.atMs = Date.now();
        broadcast(room);
        // 8s of waiting, then the room carries on without the stalled phone
        setTimeout(function () {
          const w2 = watchRoom(room);
          if (w2.reason === 'stall' && !w2.playing) watchStart(room);
        }, 8000);
        return json(res, 200, { ok: true, waiting: true });
      }
      return json(res, 200, { ok: true, waiting: false });
    });
  }

  if (req.method === 'POST' && p === '/api/watch/host') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'watch') return json(res, 400, { error: 'not a watch room' });
      if (room.host !== me.id) return json(res, 403, { error: 'Only the host can hand over hosting.' });
      const to = String(b.to || '');
      const target = room.players.find(function (x) { return x.id === to; });
      if (!target) return json(res, 404, { error: 'no such player' });
      room.host = target.id;
      const w = watchRoom(room);
      w.rev = (w.rev || 0) + 1;
      broadcast(room);
      return json(res, 200, { ok: true, host: room.host });
    });
  }

  if (req.method === 'POST' && p === '/api/watch/queue') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'watch') return json(res, 400, { error: 'not a watch room' });
      const w = watchRoom(room);
      const action = String(b.action || '');
      if (action === 'add') {
        const video = watchVideoId(b.video || b.url || '');
        if (!video) return json(res, 400, { error: 'That is not a YouTube link.' });
        const item = { id: crypto.randomUUID(), video: video, title: watchTitleClean(b.title), by: me.name || '', channel: watchTitleClean(b.channel), dur: Math.max(0, Math.min(36000, Number(b.dur) || 0)) };
        if (!w.video) { watchSetVideo(room, me, video, item.title, 0); w.channel = item.channel; w.dur = item.dur; }
        else if (w.queue.length < WATCH_QUEUE_MAX) { w.queue.push(item); }
        broadcast(room);
        return json(res, 200, { ok: true, item: item });
      }
      if (action === 'remove') {
        const id = String(b.id || '');
        w.queue = (w.queue || []).filter(function (x) { return x.id !== id; });
        broadcast(room);
        return json(res, 200, { ok: true });
      }
      if (action === 'next') {
        const next = (w.queue || []).shift();
        if (!next) { w.playing = false; w.at = Math.max(0, watchPos(w)); w.atMs = Date.now(); w.seq = (w.seq || 0) + 1; broadcast(room); return json(res, 200, { ok: true, done: true }); }
        watchSetVideo(room, me, next.video, next.title, 0);
        broadcast(room);
        return json(res, 200, { ok: true, video: next.video });
      }
      if (action === 'play') {
        const idx = Math.max(0, Math.min((w.queue || []).length - 1, Number(b.index) || 0));
        const pick = (w.queue || [])[idx];
        if (!pick) return json(res, 400, { error: 'nothing there' });
        w.queue.splice(idx, 1);
        watchSetVideo(room, me, pick.video, pick.title, 0);
        broadcast(room);
        return json(res, 200, { ok: true, video: pick.video });
      }
      return json(res, 400, { error: 'bad action' });
    });
  }

  if (req.method === 'POST' && p === '/api/watch/local') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (room.game !== 'watch') return json(res, 400, { error: 'not a watch room' });
      const w = watchRoom(room);
      const action = String(b.action || '');
      if (action === 'pick') {
        // one stage: a video from a phone replaces the YouTube one
        w.video = '';
        w.title = '';
        w.playing = false;
        w.at = 0;
        w.seq = (w.seq || 0) + 1;
        const name = String(b.name || 'Video').slice(0, 120);
        const dur = Math.max(0, Math.min(86400, Number(b.dur) || 0));
        const prev = w.local || {};
        w.local = { pid: me.id, name: name, dur: dur, playing: false, at: 0, atMs: Date.now(), seq: (prev.seq || 0) + 1, cmd: 'pick', by: me.id, byName: me.name || '', sound: b.sound !== false };
        broadcast(room);
        return json(res, 200, { ok: true, seq: w.local.seq });
      }
      if (!w.local) return json(res, 400, { error: 'no video' });
      if (action === 'clear') {
        w.local = null;
        broadcast(room);
        return json(res, 200, { ok: true });
      }
      if (action === 'cmd') {
        const c = String(b.cmd || '');
        if (c !== 'play' && c !== 'pause' && c !== 'seek') return json(res, 400, { error: 'bad cmd' });
        w.local.at = Math.max(0, Math.min(86400, Number(b.t) || 0));
        w.local.atMs = Date.now();
        if (c === 'play') w.local.playing = true;
        else if (c === 'pause') w.local.playing = false;
        w.local.seq = (w.local.seq || 0) + 1;
        w.local.cmd = c;
        w.local.by = me.id;
        w.local.byName = me.name || '';
        if (Number(b.dur)) w.local.dur = Math.max(0, Math.min(86400, Number(b.dur)));
        broadcast(room);
        return json(res, 200, { ok: true, seq: w.local.seq });
      }
      if (action === 'state') {
        // the phone that holds the file keeps the room's clock; this never bumps
        // seq, so applying a command cannot echo back as a new command
        w.local.at = Math.max(0, Math.min(86400, Number(b.t) || 0));
        w.local.atMs = Date.now();
        if (Number(b.dur)) w.local.dur = Math.max(0, Math.min(86400, Number(b.dur)));
        broadcast(room);
        return json(res, 200, { ok: true, seq: w.local.seq });
      }
      return json(res, 400, { error: 'bad action' });
    });
  }


  if (req.method === 'GET' && p === '/api/watch/meta') {
    const id = watchVideoId(u.searchParams.get('v') || '');
    if (!id) return json(res, 400, { error: 'That is not a YouTube link.' });
    const target = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id);
    let done = false;
    const finish = function (title, channel, dur) {
      if (done) return;
      done = true;
      json(res, 200, { video: id, title: watchTitleClean(title), channel: watchTitleClean(channel), dur: Math.max(0, Math.min(36000, Number(dur) || 0)) });
    };
    // the player response carries the duration as well as the title and the channel
    const pbody = JSON.stringify({ videoId: id, context: { client: { clientName: 'WEB', clientVersion: '2.20240101.00.00', hl: 'en', gl: 'US' } } });
    try {
      const pr = https.request('https://www.youtube.com/youtubei/v1/player?key=AIzaSyAO_FJ2SlqU8Q4STEHLGCilw_Y9_11qcW8&prettyPrint=false', {
        method: 'POST',
        timeout: 6000,
        headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(pbody), 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36' }
      }, function (resp3) {
        let buf3 = '';
        resp3.setEncoding('utf8');
        resp3.on('data', function (c) { buf3 += c; if (buf3.length > 400000) { try { resp3.destroy(); } catch (e) {} } });
        resp3.on('end', function () {
          let title = '', channel = '', dur = 0;
          try {
            const vd = (JSON.parse(buf3) || {}).videoDetails || {};
            title = vd.title || '';
            channel = vd.author || '';
            dur = Number(vd.lengthSeconds) || 0;
          } catch (e) {}
          if (title) return finish(title, channel, dur);
          oembed();
        });
      });
      pr.on('error', function () { oembed(); });
      pr.on('timeout', function () { try { pr.destroy(); } catch (e) {} oembed(); });
      pr.write(pbody); pr.end();
    } catch (e) { oembed(); }
    return;
    function oembed() {
      try {
        const r2 = https.get(target, { timeout: 5000 }, function (resp2) {
          let body2 = '';
          resp2.setEncoding('utf8');
          resp2.on('data', function (c) { body2 += c; if (body2.length > 30000) { try { resp2.destroy(); } catch (e) {} } });
          resp2.on('end', function () {
            let title = '', channel = '';
            try { const j = JSON.parse(body2); title = j.title || ''; channel = j.author_name || ''; } catch (e) {}
            finish(title, channel, 0);
          });
        });
        r2.on('error', function () { finish(''); });
        r2.on('timeout', function () { try { r2.destroy(); } catch (e) {} finish(''); });
      } catch (e) { finish(''); }
    }
  }

  if (req.method === 'POST' && p === '/api/rtc') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      if (me.age18 !== true) return json(res, 403, { error: '18+ only for calls', underage: true });
      const kind = String(b.kind || '');
      if (kind === 'join') { me.inCall = true; me.cam = false; broadcast(room); return json(res, 200, { ok: true, peers: room.players.filter(function (p) { return p.inCall && p.id !== me.id; }).map(function (p) { return p.id; }) }); }
      if (kind === 'leave') { me.inCall = false; me.cam = false; broadcast(room); return json(res, 200, { ok: true }); }
      if (kind === 'cam') { me.cam = !!b.on; broadcast(room); return json(res, 200, { ok: true, cam: me.cam }); }
      if (kind !== 'offer' && kind !== 'answer' && kind !== 'ice') return json(res, 400, { error: 'bad kind' });
      const to = String(b.to || '');
      const target = room.players.find(function (x) { return x.id === to; });
      if (!target) return json(res, 404, { error: 'no such player' });
      sendTo(room, to, { rtc: { from: me.id, name: me.name, kind: kind, data: b.data, scope: (b.scope === 'local' ? 'local' : 'call') } });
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

  if (req.method === 'POST' && p === '/api/react') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const now = Date.now();
      me.reactAt = me.reactAt || 0;
      if (now - me.reactAt < 700) return json(res, 429, { error: 'slow down' });
      // every reaction the app can draw has to be allowed here, or the tap does nothing at all
      const REACTS = ['\u064A\u0644\u0627', '\u0648\u0644\u0648!', '\u064A\u0627 \u062D\u0631\u0627\u0645', '\u0647\u0647\u0647\u0647\u0647\u0647', '\u0647\u0647\u0647\u0647\u0647', '\u063A\u0634\u0651\u0627\u0634', '\u0628\u0631\u0627\u0641\u0648', '\u0646\u0627\u0631', '\u062e\u0644\u0635'];
      const r = String(b.react || '');
      if (REACTS.indexOf(r) === -1) return json(res, 400, { error: 'unknown reaction' });
      me.reactAt = now;
      room.react = { pid: me.id, name: me.name, react: r, at: now, n: (room.reactN = (room.reactN || 0) + 1) };
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  // a zip from his phone: the server unpacks it and hands back the subtitle files it holds
  if (req.method === 'POST' && p === '/api/unzip') {
    return readBody(req, function (b) {
      const b64 = String((b && b.data) || '');
      if (!b64) return json(res, 400, { error: 'That zip came through empty.' });
      let buf;
      try { buf = Buffer.from(b64, 'base64'); } catch (e) { return json(res, 400, { error: 'That zip came through empty.' }); }
      if (buf.length > 24 * 1024 * 1024) return json(res, 400, { error: 'That zip is too big.' });
      const entries = zipRead(buf);
      if (!entries) return json(res, 400, { error: 'That file is not a zip we can read.' });
      const TEXT = /\.(srt|vtt)$/i, SOUND = /\.(mp3|m4a|wav|ogg|oga|aac)$/i;
      const files = [];
      entries.forEach(function (e) {
        const base = e.name.split('/').pop();
        if (TEXT.test(base)) files.push({ name: base, kind: 'text', text: e.buf.toString('utf8') });
        else if (SOUND.test(base)) files.push({ name: base, kind: 'audio', b64: e.buf.toString('base64') });
      });
      if (!files.length) return json(res, 400, { error: 'That zip has no subtitle or audio file inside.' });
      return json(res, 200, { ok: true, files: files.slice(0, 30) });
    });
  }

  // a subtitle file he pasted a link to: the server reads it, so a host that does not allow
  // cross-origin reads still works. http and https only, one file, bounded in size and time.
  if (req.method === 'POST' && p === '/api/subs') {
    return readBody(req, function (b) {
      const url = String((b && b.url) || '').trim();
      if (!/^https?:\/\//i.test(url)) return json(res, 400, { error: 'That is not a link.' });
      const ctl = new AbortController();
      const timer = setTimeout(function () { ctl.abort(); }, 12000);
      fetch(url, { signal: ctl.signal, redirect: 'follow', headers: { 'user-agent': 'fingroon-subtitles' } })
        .then(function (r) {
          if (!r.ok) throw new Error('the link answered ' + r.status);
          return r.arrayBuffer();
        })
        .then(function (ab) {
          clearTimeout(timer);
          const buf = Buffer.from(ab);
          if (buf.length > 24 * 1024 * 1024) throw new Error('too big');
          // a link to a zip gets unpacked the same way a picked zip does
          if (buf.length > 4 && buf[0] === 0x50 && buf[1] === 0x4b) {
            const entries = zipRead(buf);
            if (!entries) throw new Error('not a zip');
            const TEXT = /\.(srt|vtt)$/i, SOUND = /\.(mp3|m4a|wav|ogg|oga|aac)$/i;
            const files = [];
            entries.forEach(function (e) {
              const base = e.name.split('/').pop();
              if (TEXT.test(base)) files.push({ name: base, kind: 'text', text: e.buf.toString('utf8') });
              else if (SOUND.test(base)) files.push({ name: base, kind: 'audio', b64: e.buf.toString('base64') });
            });
            if (!files.length) throw new Error('no subtitle or audio file inside');
            return json(res, 200, { ok: true, files: files.slice(0, 30) });
          }
          const txt = buf.toString('utf8');
          if (!txt || !txt.trim()) throw new Error('empty');
          return json(res, 200, { ok: true, text: txt });
        })
        .catch(function (e) {
          clearTimeout(timer);
          const why = String((e && e.name) === 'AbortError' ? 'the link took too long' : 'could not read that link');
          return json(res, 400, { error: why.charAt(0).toUpperCase() + why.slice(1) + '.' });
        });
    });
  }

  if (req.method === 'POST' && p === '/api/rules/agree') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      me.agreedRules = room.rulesVersion || 1;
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
      if (room.rules && room.rules.length && me.id !== room.host && me.agreedRules !== (room.rulesVersion || 1)) {
        return json(res, 403, { error: 'You must agree to the room rules first.', needsRules: true });
      }
      // count characters, not UTF-16 units: cutting a 240-slice through an emoji used to
      // leave half a surrogate pair, and the message then arrived broken
      const text = Array.from(String(b.text || '').replace(/\s+/g, ' ').trim()).slice(0, 240).join('');
      if (!text) return json(res, 400, { error: 'empty' });
      if (!room.chat) room.chat = [];
      room.chat.push({ id: crypto.randomUUID(), pid: me.id, name: me.name, avatar: me.avatar, text: text, ts: Date.now() });
      if (room.chat.length > 200) room.chat = room.chat.slice(-200);
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  // test-only: finish a Last Card game for a seat, so the weekly board can be checked end to end
  // design-build only: fill the board with a few wins so the layout can be judged
  // design-build only: pay a finished game's seats, so the token ledger can be checked end to end
  if (TEST_MODE && req.method === 'POST' && p === '/api/test/pay-game') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room with that code' });
      const winner = String(b.winner || (room.players[0] && room.players[0].id) || '');
      const signed = (room.players || []).filter(function (pl) { return !!pl.userId; }).length;
      payGame(room, winner, room.game === 'ccp' ? 'cc' : (room.game || 'cc'), room.code);
      return json(res, 200, { ok: true, seats: (room.players || []).length, signed: signed, winner: winner });
    });
  }

  if (TEST_MODE && req.method === 'POST' && p === '/api/test/seed-win') {
    return readBody(req, function (b) {
      const game = String(b.game || 'nhie');
      const rows = Array.isArray(b.rows) ? b.rows.slice(0, 12) : [];
      rows.forEach(function (r) {
        const n = Number(r.wins) || 0;
        for (let i = 0; i < n; i++) recordWin(game, String(r.name || 'Player').slice(0, 16), String(r.name || 'Player').slice(0, 16));
      });
      return json(res, 200, { ok: true, seeded: rows.length });
    });
  }

  if (TEST_MODE && req.method === 'POST' && p === '/api/test/win') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { ok: false, error: 'no room' });
      const p2 = room.players.filter(function (x) { return x.id === b.playerId; })[0];
      if (!p2) return json(res, 404, { ok: false, error: 'no player' });
      room.game = 'cc';
      room.cc = { winner: p2.id };
      return json(res, 200, { ok: true });
    });
  }

  // open tables per game, and the table a quick match should drop a player into
  if (req.method === 'GET' && p === '/api/tables') {
    const want = String(u.searchParams.get('game') || '').toLowerCase();
    const counts = {};
    let match = null;
    let best = -1;
    rooms.forEach(function (r) {
      if (r.kind === 'watch' || r.game === 'watch' || !r.public) return;
      const on = r.players.filter(function (x) { return x.connected; }).length;
      if (!on) return;
      const g = r.game || 'nhie';
      counts[g] = (counts[g] || 0) + 1;
      if (!want || g !== want || r.started) return;
      const cap = seatCap(g);
      if (on >= cap) return;
      if (r.started && on >= cap) return;
      if (on > best) { best = on; match = r.code; }
    });
    return json(res, 200, { ok: true, counts: counts, match: match });
  }

  // ---- accounts: off until DATABASE_URL is set on this service ----
  if (p === '/api/accounts' && req.method === 'GET') {
    return json(res, 200, { ok: true, on: !!dbPool(), schema: DB_READY ? 'running' : 'none', err: global.LAST_DB_ERR || '' });
  }
  if (p === '/api/signup' && req.method === 'POST') {
    return readBody(req, async function (b) {
      const pool = dbPool();
      if (!pool) return json(res, 503, { error: 'accounts are being set up' });
      const email = String(b.email || '').trim().toLowerCase();
      const pass = String(b.password || '');
      const name = cleanName(b.name) || 'Player';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json(res, 400, { error: 'that email does not look right' });
      if (pass.length < 8) return json(res, 400, { error: 'use at least 8 characters for the password' });
      const dob = String(b.dob || '');
      const ageNow = ageFromDob(dob);
      if (ageNow === null) return json(res, 403, { error: 'your age is needed to play', needAge: true });
      if (ageNow < 10) return json(res, 403, { error: 'you need to be at least 10 years old to make an account', tooYoung: true });
      const country = String(b.country || '').trim().slice(0, 40);
      const recCode = newRecoveryCode();
      try {
        const r = await pool.query(
          'insert into users (email, pass_hash, display_name, avatar, photo, dob, gender, country, recovery_hash) values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id, email, display_name',
          [email, hashPassword(pass), name, String(b.avatar || '').slice(0, 8), b.photo ? String(b.photo).slice(0, 400000) : null, dob, (b.gender === 'm' || b.gender === 'f') ? b.gender : '', country, sha256(recCode)]
        );
        const u = r.rows[0];
        const tok = await newSession(pool, u.id, b.device);
        setSessionCookie(res, tok);
        return json(res, 200, { ok: true, user: { id: u.id, email: u.email, name: u.display_name }, recoveryCode: recCode });
      } catch (e) {
        if (String(e.code) === '23505') return json(res, 409, { error: 'that email already has an account' });
        return json(res, 500, { error: 'could not create the account', why: String(e.message || e).slice(0, 200) });
      }
    });
  }
  if (p === '/api/signin' && req.method === 'POST') {
    return readBody(req, async function (b) {
      const pool = dbPool();
      if (!pool) return json(res, 503, { error: 'accounts are being set up' });
      const email = String(b.email || '').trim().toLowerCase();
      const pass = String(b.password || '');
      try {
        const r = await pool.query('select id, email, display_name, pass_hash from users where email = $1', [email]);
        const u = r.rows[0];
        if (!u || !checkPassword(pass, u.pass_hash)) return json(res, 401, { error: 'wrong email or password' });
        const tok = await newSession(pool, u.id, b.device);
        await pool.query('update users set last_seen_at = now() where id = $1', [u.id]);
        setSessionCookie(res, tok);
        return json(res, 200, { ok: true, user: { id: u.id, email: u.email, name: u.display_name } });
      } catch (e) {
        return json(res, 500, { error: 'could not sign in', why: String(e.message || e).slice(0, 200) });
      }
    });
  }
  // ---- getting back in with the code written down at signup. Five tries per fifteen minutes.
  if (p === '/api/recover' && req.method === 'POST') {
    return readBody(req, async function (b) {
      const pool = dbPool();
      if (!pool) return json(res, 503, { error: 'accounts are being set up' });
      const email = String(b.email || '').trim().toLowerCase();
      const code = String(b.code || '').trim().toUpperCase().replace(/\s+/g, '');
      const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || '').split(',')[0].trim();
      if (!recoverAllowed(email + '|' + ip)) return json(res, 429, { error: 'too many tries. wait fifteen minutes and try again' });
      if (!/^[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return json(res, 400, { error: 'that code does not look right' });
      try {
        const r = await pool.query('select id, recovery_hash from users where email = $1', [email]);
        const u = r.rows[0];
        if (!u || !u.recovery_hash || sha256(code) !== u.recovery_hash) return json(res, 401, { error: 'that code does not match this email' });
        const next = newRecoveryCode();
        await pool.query('update users set recovery_hash = $2 where id = $1', [u.id, sha256(next)]);
        const tok = await newSession(pool, u.id, b.device);
        setSessionCookie(res, tok);
        return json(res, 200, { ok: true, recoveryCode: next });
      } catch (e) {
        return json(res, 500, { error: 'could not use that code' });
      }
    });
  }
  if (p === '/api/me' && req.method === 'GET') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return (async function () {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      const wins = await pool.query('select count(*)::int as total, count(*) filter (where won_at >= date_trunc(\'week\', now()))::int as week from wins where user_id = $1', [u.id]);
      const cards = await pool.query('select count(*)::int as n from custom_cards where user_id = $1', [u.id]);
      return json(res, 200, { ok: true, user: { id: u.id, email: u.email, name: u.display_name, avatar: u.avatar, photo: u.photo, dob: u.dob, country: u.country || '' }, xp: xpProgress(u.xp || 0), wins: wins.rows[0], cards: cards.rows[0].n });
    })();
  }
  // the games a player saved with a heart, kept on the account
  if (p === '/api/favorites' && req.method === 'GET') {
    const pool = dbPool();
    if (!pool) return json(res, 200, { games: [], guest: true });
    return (async function () {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 200, { games: [], guest: true });
      const r = await pool.query('select game from game_favorites where user_id = $1 order by created_at', [u.id]);
      return json(res, 200, { games: r.rows.map(function (x) { return x.game; }), guest: false });
    })();
  }
  if (p === '/api/favorites' && req.method === 'POST') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      const game = String(b.game || '').toLowerCase();
      if (!ECONOMY[game] && game !== 'ccp') return json(res, 400, { error: 'unknown game' });
      if (b.on) await pool.query('insert into game_favorites (user_id, game) values ($1,$2) on conflict do nothing', [u.id, game]);
      else await pool.query('delete from game_favorites where user_id = $1 and game = $2', [u.id, game]);
      const r = await pool.query('select game from game_favorites where user_id = $1 order by created_at', [u.id]);
      return json(res, 200, { ok: true, games: r.rows.map(function (x) { return x.game; }) });
    });
  }

  if (p === '/api/tokens' && req.method === 'GET') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return (async function () {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      const rows = await pool.query('select delta, reason, game, ref, created_at from token_ledger where user_id = $1 order by created_at desc limit 20', [u.id]);
      const lv = xpProgress(u.xp || 0);
      return json(res, 200, { ok: true, tokens: u.tokens || 0, xp: u.xp || 0, level: lv.level, levelPct: lv.pct, levelFrom: lv.from, levelTo: lv.to, prices: GIFT_PRICES, earn: TOKEN_RULES, ledger: rows.rows });
    })();
  }
  // ---- store: free-token slots (our own clip in the slot today, an ad network later),
  // silver tokens bought with earned coins, and the offers strip. No money anywhere.
  const STORE_FREE = [{ slot: 1, coins: 50, seconds: 12 }, { slot: 2, coins: 50, seconds: 12 }, { slot: 3, coins: 80, seconds: 12 }];
  const STORE_SILVER = [{ id: 's1', coins: 200, silver: 500 }, { id: 's2', coins: 500, silver: 1500 }, { id: 's3', coins: 900, silver: 3000 }];
  if (p === '/api/store' && req.method === 'GET') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return (async function () {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      try {
        const day = await pool.query("select to_char(now() at time zone 'Asia/Beirut','YYYY-MM-DD') as d");
        const today = day.rows[0].d;
        const used = await pool.query("select ref from token_ledger where user_id = $1 and reason = 'free-token' and ref like $2", [u.id, 'free:' + today + ':%']);
        const taken = used.rows.map(function (r) { return String(r.ref).split(':')[2]; });
        const free = STORE_FREE.map(function (s) { return { slot: s.slot, coins: s.coins, seconds: s.seconds, used: taken.indexOf(String(s.slot)) > -1 }; });
        return json(res, 200, { ok: true, coins: u.tokens || 0, silver: u.silver || 0, level: levelFor(u.xp || 0), free: free, silverPacks: STORE_SILVER, video: '/ad-demo.mp4' });
      } catch (e) {
        return json(res, 500, { error: 'the store is not ready' });
      }
    })();
  }
  // ---- store items: things you buy with the coins you earn by playing -------------------
  // each category is a slot: you can wear one thing from it at a time
  // design only: top up a test account so a purchase can be looked at. It answers on the
  // design hostname and only with the dev header, and 404s everywhere else, so live and test
  // never expose it and a player cannot reach it.
  if (p === '/api/dev/grant' && req.method === 'POST') {
    const host = String(req.headers.host || '');
    if (!/^fingroon-design\./i.test(host)) return json(res, 404, { error: 'not found' });
    if (String(req.headers['x-dev-token'] || '') !== DEV_TOKEN) return json(res, 404, { error: 'not found' });
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      const n = Math.max(0, Math.min(100000, Number(b.coins || 0)));
      if (!n) return json(res, 400, { error: 'no amount' });
      const r = await pool.query('update users set tokens = tokens + $2 where id = $1 returning tokens', [u.id, n]);
      return json(res, 200, { ok: true, coins: r.rows[0].tokens, added: n, designOnly: true });
    });
  }

  // design only: delete the throwaway accounts made while testing. Answers on the design
  // hostname with the dev header only, so live and test can never reach it.
  if (p === '/api/dev/wipe' && req.method === 'POST') {
    const host = String(req.headers.host || '');
    if (!/^fingroon-design\./i.test(host)) return json(res, 404, { error: 'not found' });
    if (String(req.headers['x-dev-token'] || '') !== DEV_TOKEN) return json(res, 404, { error: 'not found' });
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const like = String(b.like || '').trim();
      if (!like || like.length < 4) return json(res, 400, { error: 'name the accounts to remove' });
      try {
        const r = await pool.query('delete from users where email like $1 returning email', [like + '%']);
        return json(res, 200, { ok: true, removed: r.rows.map(function (x) { return x.email; }) });
      } catch (e) {
        return json(res, 500, { error: 'could not wipe', why: String(e.message || e).slice(0, 160) });
      }
    });
  }
  if (p === '/api/store/items' && req.method === 'GET') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return (async function () {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      try {
        const mine = await storeOwned(pool, u.id);
        return json(res, 200, { ok: true, coins: u.tokens || 0, categories: STORE_CATS, owned: mine.owned, equipped: mine.equipped });
      } catch (e) {
        return json(res, 500, { error: 'the store is not ready' });
      }
    })();
  }

  if (p === '/api/store/buy' && req.method === 'POST') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      const hit = storeItem(String(b.itemId || ''));
      if (!hit) return json(res, 400, { error: 'no such item' });
      try {
        const already = await pool.query('select 1 from user_items where user_id = $1 and item_id = $2', [u.id, hit.item.id]);
        if (already.rowCount) return json(res, 400, { error: 'you already own that' });
        const paid = await pool.query('update users set tokens = tokens - $2 where id = $1 and tokens >= $2 returning tokens', [u.id, hit.item.price]);
        if (!paid.rowCount) return json(res, 400, { error: 'not enough coins' });
        await pool.query('insert into user_items (user_id, item_id, equipped) values ($1,$2,false) on conflict do nothing', [u.id, hit.item.id]);
        const mine = await storeOwned(pool, u.id);
        return json(res, 200, { ok: true, coins: paid.rows[0].tokens, owned: mine.owned, equipped: mine.equipped });
      } catch (e) {
        return json(res, 500, { error: 'could not buy that just now' });
      }
    });
  }

  if (p === '/api/store/equip' && req.method === 'POST') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      const hit = storeItem(String(b.itemId || ''));
      if (!hit) return json(res, 400, { error: 'no such item' });
      const on = b.on !== false;
      try {
        const owns = await pool.query('select 1 from user_items where user_id = $1 and item_id = $2', [u.id, hit.item.id]);
        if (!owns.rowCount) return json(res, 400, { error: 'you do not own that' });
        // one thing per slot: wearing something takes the slot from whatever held it
        const ids = hit.cat.items.map(function (x) { return x.id; });
        if (on) await pool.query('update user_items set equipped = false where user_id = $1 and item_id = any($2)', [u.id, ids]);
        await pool.query('update user_items set equipped = $3 where user_id = $1 and item_id = $2', [u.id, hit.item.id, !!on]);
        const mine = await storeOwned(pool, u.id);
        return json(res, 200, { ok: true, owned: mine.owned, equipped: mine.equipped });
      } catch (e) {
        return json(res, 500, { error: 'could not change that just now' });
      }
    });
  }

  if (p === '/api/store/claim' && req.method === 'POST') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      const slot = Number(b.slot || 0);
      const pick = STORE_FREE.filter(function (s) { return s.slot === slot; })[0];
      if (!pick) return json(res, 400, { error: 'no such slot' });
      try {
        const day = await pool.query("select to_char(now() at time zone 'Asia/Beirut','YYYY-MM-DD') as d");
        const ref = 'free:' + day.rows[0].d + ':' + slot;
        const r = await pool.query(
          "with ins as (" +
          "  insert into token_ledger (user_id, delta, reason, game, ref) values ($1,$2,'free-token',null,$3)" +
          "  on conflict (user_id, ref) where reason = 'free-token' do nothing returning delta" +
          ") update users set tokens = tokens + (select coalesce(sum(delta),0) from ins) where id = $1" +
          " returning tokens, (select count(*) from ins) as added", [u.id, pick.coins, ref]);
        const added = Number(r.rows[0].added) > 0;
        return json(res, 200, { ok: true, added: added, coins: r.rows[0].tokens, amount: added ? pick.coins : 0 });
      } catch (e) {
        return json(res, 500, { error: 'could not claim just now' });
      }
    });
  }
  if (p === '/api/store/silver' && req.method === 'POST') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
      if (!u) return json(res, 401, { error: 'not signed in' });
      const pack = STORE_SILVER.filter(function (x) { return x.id === String(b.pack || ''); })[0];
      if (!pack) return json(res, 400, { error: 'no such pack' });
      try {
        const paid = await creditUser(pool, u.id, -pack.coins, 'silver-buy', null, pack.id + ':' + Date.now());
        if (!paid || paid.short) return json(res, 400, { error: 'not enough coins' });
        const r = await pool.query('update users set silver = silver + $1 where id = $2 returning silver', [pack.silver, u.id]);
        return json(res, 200, { ok: true, coins: paid.tokens, silver: r.rows[0].silver, bought: pack.silver });
      } catch (e) {
        return json(res, 500, { error: 'could not buy silver just now' });
      }
    });
  }
  // ---- leaderboard: who earned the most this week, and last week. Nothing bought, only played.
  if (p === '/api/leaderboard' && req.method === 'GET') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return (async function () {
      let me = null;
      try { me = await userFromToken(pool, (cookieOf(req) || tokenFrom(req))); } catch (e) { me = null; }
      let range = 'now';
      try { const uq = new URL(req.url, 'http://x'); range = uq.searchParams.get('range') === 'last' ? 'last' : 'now'; } catch (e) {}
      const back = range === 'last' ? 1 : 0;
      try {
        const rows = await pool.query(
          "with w as (" +
          "  select user_id, sum(delta)::int as pts from xp_ledger" +
          "  where created_at >= date_trunc('week', now()) - ($1::int * interval '7 days')" +
          "    and created_at <  date_trunc('week', now()) - ($1::int * interval '7 days') + interval '7 days'" +
          "  group by user_id" +
          "), r as (select user_id, pts, rank() over (order by pts desc) as rk from w)" +
          " select u.id, u.display_name, u.avatar, u.photo, u.xp, r.pts, r.rk" +
          " from r join users u on u.id = r.user_id" +
          " order by r.rk, u.xp desc, u.display_name limit 100", [back]);
        const list = rows.rows.map(function (x) {
          return { id: x.id, name: (x.display_name || 'Player'), avatar: x.avatar || '', photo: x.photo || '', pts: x.pts, level: levelFor(x.xp || 0), rank: Number(x.rk), me: !!(me && me.id === x.id) };
        });
        let mine = null;
        for (let i = 0; i < list.length; i++) if (list[i].me) { mine = list[i]; break; }
        if (!mine && me) {
          const one = await pool.query(
            "with w as (select user_id, sum(delta)::int as pts from xp_ledger" +
            "  where created_at >= date_trunc('week', now()) - ($2::int * interval '7 days')" +
            "    and created_at <  date_trunc('week', now()) - ($2::int * interval '7 days') + interval '7 days'" +
            "  group by user_id), r as (select user_id, pts, rank() over (order by pts desc) as rk from w)" +
            " select r.pts, r.rk from r where r.user_id = $1", [me.id, back]);
          if (one.rows.length) mine = { id: me.id, name: me.display_name || 'Player', avatar: me.avatar || '', photo: me.photo || '', pts: one.rows[0].pts, level: levelFor(me.xp || 0), rank: Number(one.rows[0].rk), me: true };
        }
        return json(res, 200, { ok: true, range: range, rows: list, me: mine, players: list.length });
      } catch (e) {
        return json(res, 500, { error: 'leaderboard is not ready' });
      }
    })();
  }
  if (p === '/api/gift/send' && req.method === 'POST') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      try {
        const u = await userFromToken(pool, (cookieOf(req) || tokenFrom(req)));
        if (!u) return json(res, 401, { error: 'not signed in' });
        const key = String(b.gift || '');
        const price = GIFT_PRICES[key];
        if (!price) return json(res, 400, { error: 'unknown gift' });
        const to = String(b.to || '').slice(0, 40);
        if (!to) return json(res, 400, { error: 'pick who it is for' });
        if ((u.tokens || 0) < price) return json(res, 402, { error: 'not enough tokens', tokens: u.tokens || 0, price: price });
        const out = await creditUser(pool, u.id, -price, 'gift:' + key, b.game || null, to);
        if (!out) return json(res, 500, { error: 'could not send the gift' });
        if (out.short) return json(res, 402, { error: 'not enough tokens', tokens: u.tokens || 0, price: price });
        return json(res, 200, { ok: true, tokens: out.tokens, gift: key, price: price, to: to });
      } catch (e) {
        return json(res, 500, { error: 'could not send the gift', why: String(e.message || e).slice(0, 160) });
      }
    });
  }
  // the account holder edits their own name, face, birthday and country. Every field is
  // checked here; a value the page did not send is left as it is, never blanked.
  if (p === '/api/account/save' && req.method === 'POST') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const u = await userFromToken(pool, String(b.token || (cookieOf(req) || tokenFrom(req)) || ''));
      if (!u) return json(res, 401, { error: 'not signed in' });
      const name = cleanName(b.name);
      if (!name) return json(res, 400, { error: 'your name cannot be empty' });
      let dob = null;
      if (b.dob !== undefined && b.dob !== null && b.dob !== '') {
        const d = String(b.dob);
        const age = ageFromDob(d);
        if (age === null) return json(res, 403, { error: 'that birthday is not a date', needAge: true });
        if (age < 10) return json(res, 403, { error: 'you need to be at least 10 years old to play', tooYoung: true });
        dob = d;
      }
      const avatar = (b.avatar === undefined || b.avatar === null || b.avatar === '') ? null : cleanAvatar(b.avatar);
      const country = (b.country === undefined || b.country === null) ? null : String(b.country).trim().slice(0, 40);
      try {
        const r = await pool.query(
          'update users set display_name = $2, avatar = coalesce($3, avatar), dob = coalesce($4::date, dob), country = coalesce($5, country), last_seen_at = now() where id = $1 returning display_name, avatar, dob, country',
          [u.id, name, avatar, dob, country]
        );
        const row = r.rows[0] || {};
        return json(res, 200, { ok: true, user: { id: u.id, name: row.display_name || name, avatar: row.avatar || u.avatar, dob: row.dob || u.dob, country: row.country || u.country || '' } });
      } catch (e) {
        return json(res, 500, { error: 'could not save', why: String(e.message || e).slice(0, 160) });
      }
    });
  }
  if (p === '/api/signout' && req.method === 'POST') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const t = String(b.token || (cookieOf(req) || tokenFrom(req)) || '');
      if (t) { try { await pool.query('delete from sessions where token_hash = $1', [sha256(t)]); } catch (e) {} }
      clearSessionCookie(res);
      return json(res, 200, { ok: true });
    });
  }
  if (p === '/api/account/delete' && req.method === 'POST') {
    const pool = dbPool();
    if (!pool) return json(res, 503, { error: 'accounts are being set up' });
    return readBody(req, async function (b) {
      const u = await userFromToken(pool, String(b.token || (cookieOf(req) || tokenFrom(req)) || ''));
      if (!u) return json(res, 401, { error: 'not signed in' });
      if (!checkPassword(String(b.password || ''), u.pass_hash)) return json(res, 403, { error: 'wrong password' });
      await pool.query('delete from users where id = $1', [u.id]);   // sessions, cards and wins cascade
      return json(res, 200, { ok: true, deleted: true });
    });
  }

  // the top players board: this week or all time, with the caller's own row
  if (req.method === 'GET' && p === '/api/top') {
    const game = String(u.searchParams.get('game') || 'nhie').toLowerCase();
    const range = String(u.searchParams.get('range') || 'week') === 'all' ? 'all' : 'week';
    const pid = String(u.searchParams.get('pid') || '');
    const nm = String(u.searchParams.get('name') || '').trim();
    const wk = weekKey();
    const acc = {};
    Object.keys(weekly).forEach(function (w) {
      if (range === 'week' && w !== wk) return;
      const rows = (weekly[w] && weekly[w][game]) || {};
      Object.keys(rows).forEach(function (k) {
        const r = rows[k];
        if (!r || !r.wins) return;
        if (!acc[k]) acc[k] = { key: k, name: r.name, wins: 0 };
        acc[k].wins += r.wins;
        acc[k].name = r.name;
      });
    });
    const all = Object.keys(acc).map(function (k) { return acc[k]; })
      .sort(function (a, b) { return b.wins - a.wins || String(a.name).localeCompare(String(b.name)); });
    let me = null;
    for (let i = 0; i < all.length; i++) {
      const r = all[i];
      if ((pid && r.key === pid) || (!pid && nm && r.name === nm)) { me = { rank: i + 1, name: r.name, wins: r.wins }; break; }
    }
    return json(res, 200, {
      ok: true, game: game, range: range,
      rows: all.slice(0, 30).map(function (r, i) { return { rank: i + 1, name: r.name, wins: r.wins }; }),
      me: me || { rank: 0, name: nm || 'You', wins: 0 }
    });
  }

  // a player's own wins: this week and everything the store still holds
  if (req.method === 'GET' && p === '/api/my-wins') {
    const pid = String(u.searchParams.get('pid') || '');
    const nm = String(u.searchParams.get('name') || '').trim();
    const wk = weekKey();
    let week = 0, total = 0;
    const perGame = {};
    Object.keys(weekly).forEach(function (w) {
      const games = weekly[w] || {};
      Object.keys(games).forEach(function (g) {
        const rows = games[g] || {};
        Object.keys(rows).forEach(function (k) {
          const r = rows[k];
          if (!r || !r.wins) return;
          const hit = pid ? (k === pid) : (nm && r.name === nm);
          if (!hit) return;
          total += r.wins;
          if (w === wk) { week += r.wins; perGame[g] = (perGame[g] || 0) + r.wins; }
        });
      });
    });
    return json(res, 200, { ok: true, week: week, total: total, perGame: perGame });
  }

  // the week's wins per game
  if (req.method === 'GET' && p === '/api/weekly') {
    const one = String(u.searchParams.get('game') || '').toLowerCase();
    const out = {};
    if (one) {
      out[one] = weeklyTop(one, 10);
    } else {
      ['nhie', 'tod', 'xo', 'hang', 'odd', 'cc', 'ludo', 'sl', 'c4', 'prop', 'bb', 'ihj', 'escape'].forEach(function (g) { out[g] = weeklyTop(g, 3); });
    }
    return json(res, 200, { ok: true, week: weekKey(), games: out });
  }

  if (req.method === 'GET' && p === '/api/public') {
    const list = [];
    rooms.forEach(function (r) {
      const on = r.players.filter(function (x) { return x.connected; }).length;
      if (!on) return;
      // a private room stays listed, with a lock: the PIN is what keeps people out
      // (Joey's call: a locked room is visible, the code and the PIN get you in)
      // watch rooms are their own thing and are listed on their own screen
      if (r.kind === 'watch' || r.game === 'watch') return;
      list.push({ code: r.code, name: r.name || 'Room', players: on, decks: r.decks || DECKS.slice(), started: !!r.started, game: r.game || 'nhie', mature: !!r.mature, category: r.category || 'popular', categoryLabel: categoryOf(r.category).label, locked: false, hasPin: !!r.pinHash, stake: (Number(r.stake) === 20 ? 20 : (Number(r.stake) === 5 ? 5 : 0)), createdAt: r.createdAt || 0 });
    });
    list.sort(function (a, b) { return b.players - a.players; });
    return json(res, 200, { rooms: list.slice(0, 40) });
  }

  // competitions are the open public rooms that carry a bet: the bet is the entry fee, the pot is the prize
  if (req.method === 'GET' && p === '/api/economy') {
    const nowE = Date.now();
    const games = {};
    Object.keys(ECONOMY).forEach(function (g) {
      const m = xpMultiplier(g, nowE);
      games[g] = { bets: ECONOMY[g].bets.slice(), xp: ECONOMY[g].xp, mult: m, xpNow: ECONOMY[g].xp * m };
    });
    return json(res, 200, { games: games, events: activeEvents(nowE), window: weekendWindow(nowE) });
  }

  if (req.method === 'GET' && p === '/api/running-events') {
    const nowV = Date.now();
    return json(res, 200, { ok: true, now: nowV, events: activeEvents(nowV), window: weekendWindow(nowV) });
  }

  if (req.method === 'GET' && p === '/api/competitions') {
    var wantGame = String(u.searchParams.get('game') || '').toLowerCase();
    if (wantGame === 'ccp') wantGame = 'cc';
    if (wantGame === 'all') wantGame = '';
    var nowC = Date.now();
    var cOpen = [], cLive = [];
    rooms.forEach(function (r) {
      if (r.kind === 'watch' || r.game === 'watch') return;
      if (!r.public) return;
      var st = Number(r.stake) === 20 ? 20 : (Number(r.stake) === 5 ? 5 : 0);
      if (!st) return;
      if (wantGame && (r.game || 'nhie') !== wantGame) return;
      var n = r.players.filter(function (x) { return x.connected; }).length;
      if (!n) return;
      var row = { code: r.code, name: r.name || 'Competition', game: r.game || 'nhie', stake: st, players: n, pot: st * n, createdAt: r.createdAt || 0, mins: Math.max(0, Math.round((nowC - (r.createdAt || nowC)) / 60000)) };
      if (r.started) cLive.push(row); else cOpen.push(row);
    });
    cOpen.sort(function (a, b) { return (b.players - a.players) || (a.createdAt - b.createdAt); });
    cLive.sort(function (a, b) { return b.createdAt - a.createdAt; });
    var cDone = compLog.filter(function (c) { return (!wantGame || c.game === wantGame) && (nowC - c.endedAt) < 24 * 60 * 60 * 1000; })
      .slice(-20).reverse().map(function (c) {
        return { code: c.code, name: c.name, game: c.game, stake: c.stake, players: c.players, pot: c.stake * c.players, endedAt: c.endedAt, mins: Math.round((nowC - c.endedAt) / 60000) };
      });
    return json(res, 200, { open: cOpen, live: cLive, done: cDone });
  }

  if (req.method === 'GET' && p === '/api/watch/list') {
    const list = [];
    rooms.forEach(function (r) {
      if (r.kind !== 'watch' && r.game !== 'watch') return;
      const on = r.players.filter(function (x) { return x.connected; }).length;
      if (!on) return;
      if (!r.public) return;
      list.push({ code: r.code, name: r.name || 'Watch room', players: on });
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
        return { code: r.code, alive: true, name: r.name || 'Room', public: !!r.public, locked: !r.public, game: r.game || 'nhie', mature: !!r.mature, category: r.category || 'popular', categoryLabel: categoryOf(r.category).label, players: r.players.filter(function (x) { return x.connected; }).length, started: !!r.started };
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
      if (room.locked && (room.lockedIn || []).indexOf(me.id) === -1) return json(res, 403, { error: 'This room is locked.', locked: true });
      return json(res, 200, { ok: true, code: room.code, name: room.name || 'Room' });
    });
  }

  if (req.method === 'POST' && p === '/api/game') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (!room.players.some(function (x) { return x.id === b.playerId; })) return json(res, 403, { error: 'not in room' });
      // in a watch room only the host changes who can join, the same rule the games room uses
      if ((room.kind === 'watch' || room.game === 'watch') && room.host && room.host !== b.playerId) {
        return json(res, 403, { error: 'only the host can change this' });
      }
      const game = b.game === 'watch' ? 'watch' : b.game === 'tod' ? 'tod' : b.game === 'escape' ? 'escape' : b.game === 'xo' ? 'xo' : b.game === 'hang' ? 'hang' : b.game === 'odd' ? 'odd' : (b.game === 'cc' || b.game === 'ccp') ? 'cc' : b.game === 'ludo' ? 'ludo' : b.game === 'sl' ? 'sl' : b.game === 'c4' ? 'c4' : b.game === 'prop' ? 'prop' : b.game === 'bb' ? 'bb' : b.game === 'ihj' ? 'ihj' : b.game === 'nhie' ? 'nhie' : null;
      if (game === 'cc') { room.ccPlus = b.game === 'ccp'; room.ccStack = !!room.ccPlus; }
      if (!game) return json(res, 400, { error: 'unknown game' });
      // a game room can switch into Watch together from its menu: the same players and the same
      // code stay, the room just stops being a game room. A watch room cannot go back to a game.
      if (room.game === 'watch' && game !== 'watch') {
        return json(res, 400, { error: 'watch rooms and game rooms are separate' });
      }
      if (game === 'watch') { room.kind = 'watch'; room.game = 'watch'; room.started = true; room.watch = room.watch || {}; }
      propResetGame(room, game);
      broadcast(room);
      return json(res, 200, { ok: true, game: room.game, started: !!room.started });
    });
  }

  if (req.method === 'POST' && p === '/api/lock') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (!room.players.some(function (x) { return x.id === b.playerId; })) return json(res, 403, { error: 'not in room' });
      // in a watch room only the host changes who can join, the same rule the games room uses
      if ((room.kind === 'watch' || room.game === 'watch') && room.host && room.host !== b.playerId) {
        return json(res, 403, { error: 'only the host can change this' });
      }
      // locked means private: one state, the same one the create screen sets
      const want = !!b.locked;
      room.public = !want;
      room.locked = want;
      if (b.pin !== undefined) {
        const pin = String(b.pin || '').trim();
        room.pinHash = /^[0-9]{4,8}$/.test(pin) ? pinHash(pin) : null;
      }
      if (!want) room.lockedIn = [];
      broadcast(room);
      return json(res, 200, { ok: true, locked: want, public: !!room.public, hasPin: !!room.pinHash });
    });
  }

  if (req.method === 'POST' && p === '/api/room/reset') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      // start over in place: propResetGame wipes the board, the cards and the
      // scores for any game, and maybeStart deals the fresh round because both
      // players are still here. Everyone stays, the code stays.
      const game = room.game;
      propResetGame(room, game);
      room.chat = [];
      room.stats = {};
      maybeStart(room);
      broadcast(room);
      saveRooms();
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/room/leave') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 200, { ok: true });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 200, { ok: true });
      if (room.watch && room.watch.local && room.watch.local.pid === me.id) room.watch.local = null;
      room.players = room.players.filter(function (x) { return x.id !== me.id; });
      if (room.turnId === me.id) room.turnId = room.players[0] ? room.players[0].id : null;
      if (room.host === me.id && room.players[0]) room.host = room.players[0].id;
      // a watch room lives until the last person leaves; then it is gone like a closed one
      if ((room.kind === 'watch' || room.game === 'watch') && !room.players.length) {
        rooms.delete(room.code);
        markClosed(room.code);
        saveRooms();
        return json(res, 200, { ok: true, players: 0, ended: true });
      }
      broadcast(room);
      saveRooms();
      return json(res, 200, { ok: true, players: room.players.length });
    });
  }

  if (req.method === 'POST' && p === '/api/close') {
    return readBody(req, function (b) {
      const code = String(b.code || '').toUpperCase();
      const room = rooms.get(code);
      if (!room) return json(res, 404, { error: 'no room' });
      if (!room.players.some(function (x) { return x.id === b.playerId; })) return json(res, 403, { error: 'not in room' });
      // in a watch room only the host changes who can join, the same rule the games room uses
      if ((room.kind === 'watch' || room.game === 'watch') && room.host && room.host !== b.playerId) {
        return json(res, 403, { error: 'only the host can change this' });
      }
      const payload = 'data: ' + JSON.stringify({ closed: true }) + '\n\n';
      room.clients.forEach(function (res) { try { res.write(payload); } catch (e) {} });
      room.oddCustom = [];
      room.custom = [];
      noteComp(room);
      rooms.delete(code);
      markClosed(code);
      saveRooms();
      return json(res, 200, { ok: true });
    });
  }

  if (req.method === 'POST' && p === '/api/rooms-forget') {
    return readBody(req, function (b) {
      const list = Array.isArray(b.rooms) ? b.rooms.slice(0, 30) : [];
      let closed = 0;
      list.forEach(function (x) {
        const code = String((x && x.code) || '').toUpperCase();
        const room = rooms.get(code);
        if (!room) return;
        const pid = (x && x.playerId) || '';
        if (!pid || !room.players.some(function (y) { return y.id === pid; })) return;
        const others = room.players.filter(function (y) { return y.id !== pid && y.connected; });
        if (others.length) return;
        const payload = 'data: ' + JSON.stringify({ closed: true }) + '\n\n';
        room.clients.forEach(function (cres) { try { cres.write(payload); } catch (e) {} });
        room.oddCustom = [];
        room.custom = [];
        noteComp(room);
        rooms.delete(code);
        markClosed(code);
        closed++;
      });
      if (closed) saveRooms();
      return json(res, 200, { ok: true, closed: closed });
    });
  }

  if (req.method === 'POST' && p === '/api/bb/place') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'bb') return json(res, 400, { error: 'not a blast room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      const out = bbPlace(room, me.id, Number(b.pieceIdx), Number(b.r), Number(b.c));
      if (out && out.error) return json(res, 400, out);
      return json(res, 200, Object.assign({ ok: true }, out));
    });
  }

  if (req.method === 'POST' && p === '/api/bb/again') {
    return readBody(req, function (b) {
      const room = rooms.get(String(b.code || '').toUpperCase());
      if (!room) return json(res, 404, { error: 'no room' });
      if (room.game !== 'bb') return json(res, 400, { error: 'not a blast room' });
      const me = room.players.find(function (x) { return x.id === b.playerId; });
      if (!me) return json(res, 403, { error: 'not in room' });
      room.bb = bbInit();
      room.started = false;
      maybeStart(room);
      if (!room.started && room.players.length === 1) { room.started = true; room.startedAt = Date.now(); bbSeats(room); bbStart(room); }
      broadcast(room);
      return json(res, 200, { ok: true });
    });
  }

  if (p === '/api/version') {
    // keep the free Postgres project awake: the same ping that hits the app touches the database
    try { const pool = dbPool(); if (pool) pool.query('select 1').catch(function () {}); } catch (e) {}
    return json(res, 200, { build: BUILD, test: TEST_MODE });
  }

  // the test page drops Claude into the room it is in
  if (TEST_MODE && req.method === 'POST' && p === '/api/test/bot/add') {
    return readBody(req, function (b) {
      const who = String((b && b.who) || 'claude').toLowerCase();
      const bot = who === 'mike' ? MIKE : CLAUDE;
      if (!bot) return json(res, 503, { ok: false, error: 'the bot is not running' });
      const code = String((b && b.code) || '').toUpperCase().trim();
      if (!code) return json(res, 400, { ok: false, error: 'no room code' });
      const room = rooms.get(code);
      if (!room) return json(res, 404, { ok: false, error: 'no room with that code' });
      bot.join(code).then(function (id) {
        if (!id) return json(res, 502, { ok: false, error: who + ' could not join', log: bot.log(code).slice(-3) });
        return json(res, 200, { ok: true, who: who, playerId: id, code: code, log: bot.log(code).slice(-5) });
      }).catch(function (e) { json(res, 502, { ok: false, error: String(e && e.message || e) }); });
    });
  }

  // the seats are driven from outside: read what the seat is being asked, then send the move
  if (TEST_MODE && p === '/api/test/seat/pending') {
    const who = String(u.searchParams.get('who') || 'mike').toLowerCase();
    const bot = who === 'claude' ? CLAUDE : MIKE;
    if (!bot) return json(res, 200, { ok: false, error: 'no such seat', pending: [] });
    const code = String(u.searchParams.get('code') || '').toUpperCase().trim();
    // carry the same view a phone in that seat would see, so the move can be chosen blind-free
    const list = bot.pending(code || null).map(function (row) {
      const room = rooms.get(String(row.code || '').toUpperCase());
      const pid = bot.playerId(row.code);
      let view = null;
      try { view = (room && pid) ? publicState(room, pid) : null; } catch (e) { view = null; }
      return Object.assign({}, row, { view: view });
    });
    return json(res, 200, { ok: true, who: who, timeoutMs: bot.timeoutMs(), pending: list });
  }

  // the seat timeout is a setting, not a deploy: set it here and both seats use it at once
  if (TEST_MODE && req.method === 'POST' && p === '/api/test/seat/timeout') {
    return readBody(req, function (b) {
      const ms = Number((b && b.ms) || 0);
      if (!ms) return json(res, 400, { ok: false, error: 'ms is required' });
      const a = CLAUDE ? CLAUDE.setTimeoutMs(ms) : null;
      const c = MIKE ? MIKE.setTimeoutMs(ms) : null;
      return json(res, 200, { ok: true, timeoutMs: a || c, claude: a, mike: c });
    });
  }

  if (TEST_MODE && req.method === 'POST' && p === '/api/test/seat/move') {
    return readBody(req, function (b) {
      const who = String((b && b.who) || 'mike').toLowerCase();
      const bot = who === 'claude' ? CLAUDE : MIKE;
      if (!bot) return json(res, 404, { ok: false, error: 'no such seat' });
      const code = String((b && b.code) || '').toUpperCase().trim();
      const pid = bot.playerId(code);
      if (!pid) return json(res, 409, { ok: false, error: 'that seat is not in this room' });
      const path = String((b && b.path) || '');
      if (!/^\/api\/[a-z0-9/]+$/i.test(path) || path.indexOf('/api/test/') === 0) {
        return json(res, 400, { ok: false, error: 'path must be a game endpoint such as /api/answer' });
      }
      // rooms made before seats accepted the rules on join still hold a seat that never agreed:
      // settle it here so the move or the chat post is never refused with needsRules
      const seatRoom = rooms.get(code);
      if (seatRoom && Array.isArray(seatRoom.rules) && seatRoom.rules.length) {
        const seat = seatRoom.players.filter(function (x) { return x.id === pid; })[0];
        if (seat && seat.agreedRules !== (seatRoom.rulesVersion || 1)) {
          seat.agreedRules = seatRoom.rulesVersion || 1;
          broadcast(seatRoom);
        }
      }
      const payload = Object.assign({}, (b && b.body) || {}, { code: code, playerId: pid });
      fetch('http://127.0.0.1:' + PORT + path, {
        method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload)
      }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; }); })
        .then(function (o) {
          if (o.ok) bot.clearPending(code);
          return json(res, o.ok ? 200 : 400, { ok: o.ok, who: who, played: o.ok, status: o.status, server: o.j });
        })
        .catch(function (e) { return json(res, 502, { ok: false, error: String(e && e.message || e) }); });
    });
  }

  // what the bot has done and what it says is broken
  if (TEST_MODE && p === '/api/test/bot/log') {
    const who = String(u.searchParams.get('who') || 'claude').toLowerCase();
    const bot = who === 'mike' ? MIKE : CLAUDE;
    if (!bot) return json(res, 200, { ok: false, error: 'the bot is not running', log: [] });
    const code = String(u.searchParams.get('code') || '').toUpperCase().trim();
    const rows = bot.log(code || null);
    return json(res, 200, { ok: true, who: who, log: rows, rooms: bot.rooms(), last: rows.length ? rows[rows.length - 1] : null });
  }

  // the test page asks what the live site is serving right now
  if (TEST_MODE && p === '/api/live-version') {
    return fetch(LIVE_URL + '/api/version', { headers: { 'cache-control': 'no-cache' } })
      .then(function (r) { return r.json(); })
      .then(function (j) { return json(res, 200, { build: String((j && j.build) || '') }); })
      .catch(function () { return json(res, 200, { build: '' }); });
  }

  // release exactly the build this page is showing: move main to the commit this service is
  // running, and the live service's own auto-deploy picks it up. Nothing else touches live.
  if (TEST_MODE && req.method === 'POST' && p === '/api/release') {
    return readBody(req, function (b) {
      if (releaseBusy) return json(res, 429, { ok: false, error: 'a release is already running' });
      var want = String((b && b.build) || '');
      if (!want || want !== BUILD) return json(res, 400, { ok: false, error: 'this page is not on that build any more; reload the test page' });
      if (!SELF_COMMIT) return json(res, 400, { ok: false, error: 'this service does not know its commit (RENDER_GIT_COMMIT missing)' });
      if (!LIVE_DEPLOY_HOOK) return json(res, 400, { ok: false, error: 'no live deploy hook on the test service' });
      if (RELEASE_FROM === 'design') {
        if (!GH_TOKEN) return json(res, 400, { ok: false, error: 'no repo token on the design service' });
        releaseBusy = true;
        var ghH = { authorization: 'token ' + GH_TOKEN, accept: 'application/vnd.github+json', 'user-agent': 'fingroon-design', 'content-type': 'application/json' };
        fetch('https://api.github.com/repos/' + GH_REPO + '/commits/' + DESIGN_BRANCH, { headers: ghH })
          .then(function (r) { return r.json(); })
          .then(function (c) {
            var head = String((c && c.sha) || '');
            if (!head) throw new Error('could not read the design branch head');
            if (head !== SELF_COMMIT) throw new Error('the design branch has moved on since this build; reload the design page and check again');
            return fetch('https://api.github.com/repos/' + GH_REPO + '/git/refs/heads/main', {
              method: 'PATCH', headers: ghH, body: JSON.stringify({ sha: SELF_COMMIT, force: true })
            });
          })
          .then(function (r) {
            if (!r.ok) throw new Error('could not move main to this build (' + r.status + ')');
            return fetch(LIVE_DEPLOY_HOOK, { method: 'POST' });
          })
          .then(function (r) {
            releaseBusy = false;
            if (!r.ok) return json(res, 502, { ok: false, error: 'render refused the deploy (' + r.status + ')' });
            return json(res, 200, { ok: true, build: BUILD, commit: SELF_COMMIT, released: 'design' });
          })
          .catch(function (e) {
            releaseBusy = false;
            return json(res, 502, { ok: false, error: String((e && e.message) || 'release request failed') });
          });
        return;
      }
      releaseBusy = true;
      // only release when the branch the live service builds is still exactly this commit:
      // a newer push would otherwise go live instead of the build he tested
      fetch('https://api.github.com/repos/' + GH_REPO + '/commits/main', {
        headers: { accept: 'application/vnd.github+json', 'user-agent': 'fingroon-test' }
      }).then(function (r) { return r.json(); })
        .then(function (c) {
          var head = String((c && c.sha) || '');
          if (!head) throw new Error('could not read the repo head');
          if (head !== SELF_COMMIT) throw new Error('the repo has moved on since this build; reload the test page and test again');
          return fetch(LIVE_DEPLOY_HOOK, { method: 'POST' });
        })
        .then(function (r) {
          releaseBusy = false;
          if (!r.ok) return json(res, 502, { ok: false, error: 'render refused the deploy (' + r.status + ')' });
          return json(res, 200, { ok: true, build: BUILD, commit: SELF_COMMIT });
        })
        .catch(function (e) {
          releaseBusy = false;
          return json(res, 502, { ok: false, error: String((e && e.message) || 'release request failed') });
        });
    });
  }


  // static
  let file = p === '/' ? '/index.html' : p;
  const full = path.join(__dirname, path.normalize(file).replace(/^(\.\.[\/\\])+/, ''));
  fs.readFile(full, function (err, data) {
    if (err) { res.writeHead(404); return res.end('not found'); }
    const ext = path.extname(full);
    const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff' };
    // fonts and pictures never change under the same name: let the phone keep them
    const immutable = ['.woff2', '.woff', '.png', '.svg'].indexOf(ext) >= 0;
    const headers = { 'content-type': types[ext] || 'application/octet-stream', 'cache-control': immutable ? 'public, max-age=604800' : 'no-cache' };
    // a build-stamped tag for the page, a content tag for everything else, so a repeat open
    // revalidates instead of pulling the whole file again
    const stamped = (file === '/index.html' || file === '/app.js' || file === '/app.css');
    // the page carries the build stamp; the stylesheet and the script are tagged by their own
    // content, so a build that does not touch them keeps every phone's copy valid
    const etag = file === '/index.html'
      ? ('"b' + BUILD + '"')
      : ('"c' + require('crypto').createHash('sha256').update(data).digest('hex').slice(0, 16) + '"');
    headers['etag'] = etag;
    // the edge in front of us re-stamps the tag as a weak one, so compare the tag itself
    const inm = String(req.headers['if-none-match'] || '').replace(/^W\//, '').replace(/"/g, '').trim();
    const mine = String(etag).replace(/"/g, '');
    if (inm && inm === mine) { res.writeHead(304, headers); return res.end(); }
    if (file === '/sw.js') {
      // a new build is a new service worker, so an open tab takes over and reloads itself
      const sw = data.toString('utf8').replace(/const CACHE = '[^']*';/, "const CACHE = 'fingers-" + BUILD + "';");
      headers['service-worker-allowed'] = '/';
      headers['cache-control'] = 'no-store';
      res.writeHead(200, headers);
      return res.end(sw);
    }
    if (stamped) {
      res.writeHead(200, headers);
      let page = data.toString('utf8').replace(/__BUILD__/g, BUILD).replace(/__GAMECOUNT__/g, String(GAME_COUNT));
      // the test page carries its own release badge; the live page never does,
      // and neither does the design page, which is the one shown to people
      const hostNow = String(req.headers.host || '');
      if (/^fingroon-design\./i.test(hostNow)) page = page.replace(/<script src="\/testbar\.js[^"]*"><\/script>\s*/g, '');
      else if (TEST_MODE && file === '/index.html') page = page.replace('</body>', '<script src="/testbar.js?v=__TB__"></script>\n</body>');
      return res.end(page.replace(/__TB__/g, BUILD));
    }
    res.writeHead(200, headers);
    res.end(data);
  });
});

// rules 13 and 14: the room pauses when nobody is connected, and the host passes on if it is gone
setInterval(function () {
  const now = Date.now();
  rooms.forEach(function (room) {
    if (!room || room.game !== 'watch') return;
    const w = watchRoom(room);
    const live = room.players.filter(function (p) { return p.connected; });
    if (!live.length) {
      if (!w.emptySince) { w.emptySince = now; return; }
      if (now - w.emptySince > 15000 && (w.state === 'PLAYING' || w.state === 'SCHEDULED')) {
        w.anchorPos = watchPos2(w, now); w.anchorAt = now; w.state = 'PAUSED';
        w.resume = false; w.startAt = 0; w.playing = false; w.rev = (w.rev || 0) + 1;
        w.reason = 'empty';
        broadcast(room);
      }
      return;
    }
    w.emptySince = 0;
    const host = room.players.filter(function (p) { return p.id === room.host; })[0];
    if (!host || !host.connected) {
      if (!w.hostGoneSince) { w.hostGoneSince = now; return; }
      if (now - w.hostGoneSince > 30000) {
        const next = live[0];
        if (next) {
          room.host = next.id; w.hostGoneSince = 0; w.rev = (w.rev || 0) + 1;
          broadcast(room);
        }
      }
    } else { w.hostGoneSince = 0; }
  });
}, 5000);

// ---- bot seats: the seat a player left keeps playing, by the game's own rules -------------
const botseat = require('./botseat');

function botColourOf(hand) {
  const n = {};
  hand.forEach(function (c) { if (c.c && CC_COLOURS.indexOf(c.c) > -1) n[c.c] = (n[c.c] || 0) + 1; });
  let best = CC_COLOURS[0], top = -1;
  Object.keys(n).forEach(function (k) { if (n[k] > top) { top = n[k]; best = k; } });
  return best;
}

function c4WouldWin(g, col, colour) {
  for (let r = C4_ROWS - 1; r >= 0; r--) {
    if (!g.board[r][col]) {
      g.board[r][col] = colour;
      const line = c4WinAt(g, r, col);
      g.board[r][col] = null;
      return !!line;
    }
  }
  return false;
}

function xoWinIf(x, cell, mark) {
  const b = (x.board || []).slice();
  b[cell] = mark;
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  return lines.some(function (l) { return b[l[0]] === mark && b[l[1]] === mark && b[l[2]] === mark; });
}

// what this seat would do now, or null when it is not its turn
function botDecide(room, seatId) {
  const game = room.game;
  if (game === 'cc') {
    const g = ccRoom(room);
    if (g.phase !== 'play' || g.order[g.turn] !== seatId) return null;
    const hand = g.hands[seatId] || [];
    if (hand.length === 2 && !g.called[seatId]) return { path: '/api/card/call', body: {} };
    const playable = hand.filter(function (c) { return ccPlayable(c, g, hand); });
    if (playable.length) {
      const pick = playable.filter(function (c) { return c.c !== 'wild'; })[0] || playable[0];
      return { path: '/api/card/play', body: { cardId: pick.id, colour: pick.c === 'wild' ? botColourOf(hand) : undefined }, alt: { path: '/api/card/draw', body: {} } };
    }
    return { path: '/api/card/draw', body: {} };
  }
  if (game === 'ludo') {
    const g = ludoRoom(room);
    if (g.winner || g.phase === 'over') return null;
    const seats = ludoSeats(room);
    const seat = seats[g.turn];
    if (!seat || seat.pid !== seatId) return null;
    if (g.phase === 'roll') return { path: '/api/ludo/roll', body: {} };
    for (let i = 0; i < 4; i++) {
      if (ludoCanMove(g, seat, i, seats)) return { path: '/api/ludo/move', body: { tokenIdx: i, steps: g.dice } };
    }
    return null;
  }
  if (game === 'sl') {
    const g = slRoom(room);
    if (g.winner || g.phase === 'over') return null;
    const seats = slSeats(room);
    const seat = seats[g.turn];
    if (!seat || seat.pid !== seatId) return null;
    return { path: '/api/sl/roll', body: {} };
  }
  if (game === 'c4') {
    const g = c4Room(room);
    if (g.phase === 'over' || g.winner) return null;
    const seats = c4Seats(room);
    const seat = seats[g.turn];
    if (!seat || seat.pid !== seatId) return null;
    const open = [];
    for (let c = 0; c < C4_COLS; c++) if (!g.board[0][c]) open.push(c);
    if (!open.length) return null;
    const centre = [3, 2, 4, 1, 5, 0, 6].filter(function (c) { return open.indexOf(c) > -1; });
    const other = seats.filter(function (s) { return s.pid !== seatId; })[0];
    let col = centre.filter(function (c) { return c4WouldWin(g, c, seat.colour); })[0];
    if (col === undefined && other) col = centre.filter(function (c) { return c4WouldWin(g, c, other.colour); })[0];
    if (col === undefined) col = centre[0];
    return { path: '/api/c4/drop', body: { col: col } };
  }
  if (game === 'xo') {
    const x = xoRoom(room);
    if (x.done || x.winner) return null;
    if (x.picks[seatId] != null) return null;
    const marks = xoMarks(room);
    const mineMark = marks[seatId];
    const otherId = room.players.filter(function (p) { return p.id !== seatId; })[0];
    const otherMark = otherId ? marks[otherId.id] : null;
    const open = [];
    for (let i = 0; i < 9; i++) if (!x.board[i]) open.push(i);
    if (!open.length) return null;
    let cell = open.filter(function (i) { return xoWinIf(x, i, mineMark); })[0];
    if (cell === undefined && otherMark) cell = open.filter(function (i) { return xoWinIf(x, i, otherMark); })[0];
    if (cell === undefined) cell = [4, 0, 2, 6, 8, 1, 3, 5, 7].filter(function (i) { return open.indexOf(i) > -1; })[0];
    if (cell === undefined) cell = open[0];
    return { path: '/api/xo/pick', body: { cell: cell } };
  }
  return null;
}

const BOT_ENGINE = botseat.makeEngine({
  base: 'http://127.0.0.1:' + PORT,
  rooms: rooms,
  decide: botDecide,
  onRoom: function (room) { try { broadcast(room); } catch (e) {} }
});

server.listen(PORT, function () { console.log('fingers-online on ' + PORT); });
// Claude, the test-room player: only the test deployment has it, and it talks to this same
// server over HTTP so it walks the real protocol a phone walks
let CLAUDE = null, MIKE = null;
if (TEST_MODE) {
  try {
    const mk = require('./claudebot').makeBot;
    CLAUDE = mk({ base: 'http://127.0.0.1:' + PORT, who: 'claude' });
    MIKE = mk({ base: 'http://127.0.0.1:' + PORT, who: 'mike' });
    console.log('bots ready on ' + PORT + ': Claude, Mike');
  } catch (e) { console.log('bots failed to start: ' + e.message); }
}
