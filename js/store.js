/*
  Shared data layer (prototype)
  -----------------------------
  Both the public site and the owner dashboard read and write this one "database".
  In the prototype it lives in the browser's localStorage and is seeded with sample
  families and lessons. In the real version these functions become calls to a server
  with the same shapes: accounts, slots, bookings and outbox (sent messages).
*/
window.DP = (() => {
  const C = window.STUDIO_CONFIG;
  const B = C.booking;
  const HOUR = 3600e3, DAY = 864e5;

  /* ---------- Formatting helpers ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Number(n).toLocaleString('en-US');
  const fill = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)).replace(/\s{2,}/g, ' ').trim();
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));
  const toMin = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
  const toHHMM = (t) => `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
  const startOf = (slot) => { const d = fromKey(slot.date); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, slot.start); };
  const clock = (t) => { const h = Math.floor(t / 60) % 24; return { hm: `${h % 12 || 12}:${pad(t % 60)}`, ap: h < 12 ? 'am' : 'pm' }; };
  const fmtTime = (t) => { const c = clock(t); return `${c.hm} ${c.ap}`; };
  const fmtRange = (s) => `${clock(s.start).hm}–${fmtTime(s.start + s.minutes)}`;
  const fmtDate = (d, long) => d.toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtStamp = (d) => `${fmtDate(d)}, ${fmtTime(d.getHours() * 60 + d.getMinutes())}`;
  const relDay = (d) => { const diff = Math.round((d - today()) / DAY); return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : fmtDate(d, true); };
  const ago = (iso) => { const m = Math.max(1, Math.round((Date.now() - new Date(iso)) / 60e3)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
  const firstName = (n) => String(n || '').trim().split(/\s+/)[0];
  // Repeatable pseudo-random number in [0, 1) for a string, so the sample data is stable.
  const rand = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  };

  /* ---------- Config lookups ---------- */
  const owner = C.teachers.find((t) => t.owner) || C.teachers[0];
  const teacher = (id) => C.teachers.find((t) => t.id === id) || owner;
  const room = (id) => C.rooms.find((r) => r.id === id) || { id, name: id, detail: '' };
  const lesson = (id) => C.lessons.find((l) => l.id === id) || C.lessons[0];
  const price = (lessonId, minutes) => Math.round((lesson(lessonId).per45 * minutes) / 45 / 5) * 5;
  const base = { teacher: C.teacher.firstName, brand: C.teacher.name, phone: C.studio.phone, studio: C.studio.name, street: C.studio.street, email: C.studio.email, cancelHours: B.cancelHours };

  function applyTheme() {
    const s = document.documentElement.style;
    if (C.theme && C.theme.brand) s.setProperty('--brand', C.theme.brand);
    if (C.theme && C.theme.night) s.setProperty('--brand-night', C.theme.night);
  }

  /* ---------- Sample families (prototype only) ---------- */
  const FAMILIES = [
    ['Dana Park', true, [['Ava Park', 12, 'Elevate Dance Co.', 'Working on a clean double pirouette on the left.']]],
    ['Luis Romero', true, [['Sofia Romero', 15, 'Center Stage Dance', 'Contemporary solo "Undertow"; needs stamina in the last 30 seconds.']]],
    ['Keisha Brown', false, [['Maya Brown', 10, 'Rhythm Lab', ''], ['Zoe Brown', 13, 'Rhythm Lab', 'Duo with Maya this season.']]],
    ['Erin Walsh', true, [['Lily Walsh', 9, 'Pointe & Flex Academy', 'First solo season. Lyrical.']]],
    ['Priya Nair', true, [['Anika Nair', 14, 'Elevate Dance Co.', 'Mild left ankle sprain in October; no jumps on hard floors.']]],
    ['Tom Fischer', false, [['Emma Fischer', 16, 'Center Stage Dance', 'Preparing college dance auditions.']]],
    ['Grace Kim', true, [['Grace Kim', 22, '', 'Adult dancer, jazz and heels.']]],
    ['Rachel Cohen', true, [['Noa Cohen', 11, 'Rhythm Lab', '']]],
  ];

  /* ---------- Database ---------- */
  const KEY = 'dance-privates-v2';
  let db = null;
  let id = () => `x${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

  function fresh() {
    const d = { v: 2, slots: [], bookings: [], accounts: [], outbox: [], session: null, through: null };
    const agreed = addDays(today(), -60).toISOString();
    FAMILIES.forEach(([name, sms, kids], i) => {
      const [f, l] = name.toLowerCase().split(' ');
      d.accounts.push({
        id: `a${i}`, name, email: `${f}.${l}@example.com`, phone: `(555) 01${i}-${pad(31 + i * 7)}${pad(10 + i * 3)}`,
        sms, created: agreed, agreedAt: agreed, waiver: { name, at: agreed },
        dancers: kids.map(([n, age, studio, notes], j) => ({ id: `a${i}d${j}`, name: n, age, studio, notes: '', ownerNotes: notes })),
        sample: true,
      });
    });
    return d;
  }

  const overlaps = (a, b) => a.date === b.date && a.start < b.start + b.minutes && b.start < a.start + a.minutes;
  // Another time in the same room, or for the same teacher, that overlaps.
  const conflict = (slot, ignoreId) => db.slots.find((s) => s.id !== ignoreId && overlaps(s, slot) && (s.room === slot.room || s.teacher === slot.teacher));

  function seedBooking(slot) {
    const r = rand(`${slot.date}|${slot.room}|${slot.start}`), now = Date.now(), st = startOf(slot);
    const ahead = st - now > B.minNoticeHours * HOUR;
    let status = null;
    if (r < C.demo.bookedShare) status = 'approved';
    else if (ahead && r < C.demo.bookedShare + C.demo.requestShare) status = 'requested';
    if (!status) return;
    const acc = db.accounts[Math.floor(rand(`${slot.date}${slot.start}f`) * db.accounts.length)];
    const dn = acc.dancers[Math.floor(rand(`${slot.start}${slot.date}d`) * acc.dancers.length)];
    const ls = acc.dancers.length > 1 && rand(`${slot.id}duo`) < 0.5 ? 'duo' : C.lessons[Math.floor(rand(`${slot.id}l`) * (C.lessons.length - 1))].id;
    const created = status === 'requested' ? new Date(now - (1 + Math.floor(r * 300) % 20) * HOUR) : new Date(Math.min(now, st - 5 * DAY));
    db.bookings.push({ id: `b${slot.id}`, slotId: slot.id, status, accountId: acc.id, dancerId: dn.id, lesson: ls, notes: '', created: created.toISOString(), decidedAt: status === 'approved' ? created.toISOString() : null, sample: true });
  }

  function generateDay(d) {
    const k = keyOf(d), dow = d.getDay(), len = B.defaultMinutes, gap = B.gapMinutes || 0;
    (C.classes || []).filter((c) => c.day === dow).forEach((c) => {
      const s = { id: `s${k}${c.room}${toMin(c.from)}`, date: k, start: toMin(c.from), minutes: toMin(c.to) - toMin(c.from), room: c.room, teacher: c.teacher, kind: 'class', label: c.label };
      if (!conflict(s)) db.slots.push(s);
    });
    C.schedule.filter((p) => p.days.includes(dow)).forEach((p) => {
      for (let t = toMin(p.from); t + len <= toMin(p.to); t += len + gap) {
        const s = { id: `s${k}${p.room}${t}`, date: k, start: t, minutes: len, room: p.room, teacher: p.teacher, kind: 'lesson' };
        if (conflict(s)) continue;
        db.slots.push(s);
        seedBooking(s);
      }
    });
  }

  // Make sure the owner's inbox has a few requests to try.
  function ensureRequests() {
    const now = Date.now();
    const waiting = db.bookings.filter((b) => b.status === 'requested').length;
    if (waiting >= 3) return;
    const open = db.slots.filter((s) => s.kind === 'lesson' && !activeBooking(s.id) && startOf(s) - now > 30 * HOUR)
      .sort((a, b) => startOf(a) - startOf(b));
    open.filter((s, i) => i % 5 === 2).slice(0, 3 - waiting).forEach((s, i) => {
      const acc = db.accounts[(i * 3 + 1) % db.accounts.length];
      db.bookings.push({ id: `b${s.id}`, slotId: s.id, status: 'requested', accountId: acc.id, dancerId: acc.dancers[0].id, lesson: C.lessons[(i + 1) % C.lessons.length].id,
        notes: ['Competition is in three weeks, want to clean the ending.', 'Could we work on her turn sequence?', ''][i] || '', created: new Date(now - (2 + i * 5) * HOUR).toISOString(), decidedAt: null, sample: true });
    });
  }

  // Keep the generated schedule rolling: always cover this week plus weeksAhead.
  function extend() {
    const start = mondayOf(today()), horizon = addDays(start, B.weeksAhead * 7 - 1);
    let from = db.through ? addDays(fromKey(db.through), 1) : start;
    if (from < start) from = start;
    for (let d = from; d <= horizon; d = addDays(d, 1)) generateDay(d);
    if (!db.through || fromKey(db.through) < horizon) db.through = keyOf(horizon);
    ensureRequests();
  }

  function load() {
    try {
      const p = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (p && p.v === 2 && Array.isArray(p.slots)) db = p;
    } catch (e) { /* storage blocked: keep data in memory for this visit */ }
    if (!db) db = fresh();
    extend();
    save();
    return db;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignore */ } }
  function reset() { db = fresh(); extend(); save(); }
  // Reload when the other page (site or dashboard) changes the data in another tab.
  function onChange(cb) { window.addEventListener('storage', (e) => { if (e.key === KEY) { db = null; load(); cb(); } }); }

  /* ---------- Queries ---------- */
  const slot = (sid) => db.slots.find((s) => s.id === sid);
  const account = (aid) => db.accounts.find((a) => a.id === aid);
  const dancer = (acc, did) => (acc ? acc.dancers.find((x) => x.id === did) : null);
  const activeBooking = (sid) => db.bookings.find((b) => b.slotId === sid && (b.status === 'requested' || b.status === 'approved'));
  const slotsOn = (k) => db.slots.filter((s) => s.date === k).sort((a, b) => a.start - b.start || a.room.localeCompare(b.room));
  const lessonPrice = (b) => price(b.lesson, slot(b.slotId) ? slot(b.slotId).minutes : 45);

  // What a time looks like to a viewer: open | closed | past | class | held | booked | mine-req | mine
  function stateOf(s, viewerId) {
    if (s.kind === 'class') return { s: 'class' };
    const b = activeBooking(s.id);
    if (b) {
      if (viewerId && b.accountId === viewerId) return { s: b.status === 'approved' ? 'mine' : 'mine-req', b };
      return { s: b.status === 'approved' ? 'booked' : 'held', b };
    }
    const st = startOf(s), now = Date.now();
    if (st < now) return { s: 'past' };
    if (st - now < B.minNoticeHours * HOUR) return { s: 'closed' };
    return { s: 'open' };
  }

  function vars(b, note) {
    const s = slot(b.slotId), a = account(b.accountId), dn = dancer(a, b.dancerId);
    return { ...base, first: firstName(a.name), parent: a.name, dancer: dn ? firstName(dn.name) : 'your dancer', lesson: lesson(b.lesson).name.toLowerCase(),
      day: fmtDate(startOf(s)), time: fmtTime(s.start), with: teacher(s.teacher).short, room: room(s.room).name, minutes: s.minutes, note: note || '' };
  }

  // Reminders the system would send: one per confirmed upcoming lesson.
  function reminders() {
    const now = Date.now();
    return db.bookings.filter((b) => b.status === 'approved' && slot(b.slotId) && startOf(slot(b.slotId)) > now).map((b) => {
      const s = slot(b.slotId), a = account(b.accountId);
      return { b, s, a, at: new Date(startOf(s) - C.messages.reminderHoursBefore * HOUR), channels: a.sms ? ['email', 'text'] : ['email'] };
    }).sort((x, y) => x.at - y.at);
  }

  /* ---------- Messages (the outbox: what would be emailed or texted) ---------- */
  function send(channel, to, toName, subject, body) {
    db.outbox.push({ id: id(), at: new Date().toISOString(), channel, to, toName, subject: subject || '', body });
  }
  function notify(b, kind, note) {
    const t = C.messages[kind], a = account(b.accountId), v = vars(b, note);
    if (!t || !a) return;
    if (t.body) send('email', a.email, a.name, fill(t.subject, v), fill(t.body, v));
    if (t.sms && a.sms) send('text', a.phone, a.name, '', fill(t.sms, v));
  }
  const tellOwner = (b, kind) => send('text', C.studio.phone, C.teacher.name, '', fill(C.messages[kind], vars(b)));

  /* ---------- Changes ---------- */
  function upsertAccount(data) {
    let a = db.accounts.find((x) => x.email === data.email);
    if (!a) { a = { id: id(), created: new Date().toISOString(), dancers: [], sms: false, ...data }; db.accounts.push(a); }
    else Object.assign(a, data);
    return a;
  }
  function addDancer(a, d) { const x = { id: id(), notes: '', ownerNotes: '', ...d }; a.dancers.push(x); return x; }

  function request({ slotId, accountId, dancerId, lessonId, notes }) {
    const s = slot(slotId);
    if (!s || stateOf(s).s !== 'open') return { error: 'Sorry, that time is no longer open. Please pick another.' };
    const b = { id: id(), slotId, status: 'requested', accountId, dancerId, lesson: lessonId, notes: notes || '', created: new Date().toISOString(), decidedAt: null };
    db.bookings.push(b);
    notify(b, 'requestReceived');
    tellOwner(b, 'ownerNewRequest');
    save();
    return { b };
  }

  function decide(bid, approve, note) {
    const b = db.bookings.find((x) => x.id === bid);
    if (!b || b.status !== 'requested') return;
    b.status = approve ? 'approved' : 'declined';
    b.decidedAt = new Date().toISOString();
    if (note) b.ownerNote = note;
    notify(b, approve ? 'approved' : 'declined', note);
    save();
  }

  // by: 'family' or 'owner'
  function cancel(bid, by, note) {
    const b = db.bookings.find((x) => x.id === bid);
    if (!b) return;
    const wasRequest = b.status === 'requested';
    b.status = by === 'family' && wasRequest ? 'withdrawn' : 'cancelled';
    b.cancelledBy = by;
    b.decidedAt = new Date().toISOString();
    if (by === 'owner') notify(b, 'cancelled', note);
    else if (!wasRequest) tellOwner(b, 'ownerCancelled');
    save();
  }

  function bookDirect({ slotId, accountId, dancerId, lessonId, notifyFamily }) {
    const s = slot(slotId);
    if (!s || activeBooking(slotId)) return { error: 'That time already has a booking.' };
    const b = { id: id(), slotId, status: 'approved', accountId, dancerId, lesson: lessonId, notes: '', created: new Date().toISOString(), decidedAt: new Date().toISOString(), byOwner: true };
    db.bookings.push(b);
    if (notifyFamily) notify(b, 'approved');
    save();
    return { b };
  }

  // Add one time, or the same time weekly for several weeks.
  function addSlots(base0, weeks) {
    const made = [], skipped = [];
    for (let w = 0; w < weeks; w++) {
      const s = { ...base0, id: id(), date: keyOf(addDays(fromKey(base0.date), w * 7)) };
      const c = conflict(s);
      if (c) skipped.push({ s, c }); else { db.slots.push(s); made.push(s); }
    }
    save();
    return { made, skipped };
  }

  function updateSlot(sid, changes, notifyFamily) {
    const s = slot(sid);
    if (!s) return { error: 'That time no longer exists.' };
    const next = { ...s, ...changes };
    const c = conflict(next, sid);
    if (c) return { error: `That overlaps ${c.kind === 'class' ? c.label : 'another time'} in ${room(c.room).name} with ${teacher(c.teacher).short}, ${fmtRange(c)}.` };
    const moved = ['date', 'start', 'minutes', 'room', 'teacher'].some((k) => next[k] !== s[k]);
    Object.assign(s, changes);
    const b = activeBooking(sid);
    if (b && moved && notifyFamily && b.status === 'approved') notify(b, 'changed');
    save();
    return { s };
  }

  function removeSlot(sid) {
    if (activeBooking(sid)) return { error: 'Cancel or move the booking first.' };
    db.slots = db.slots.filter((s) => s.id !== sid);
    save();
    return {};
  }

  // Remove open times in a date range. Booked lessons stay and are returned for the owner to handle.
  function timeOff(fromK, toK, teacherId) {
    const inRange = (s) => s.date >= fromK && s.date <= toK && (!teacherId || s.teacher === teacherId);
    const kept = db.slots.filter((s) => inRange(s) && activeBooking(s.id));
    const before = db.slots.length;
    db.slots = db.slots.filter((s) => !inRange(s) || activeBooking(s.id));
    save();
    return { removed: before - db.slots.length, kept };
  }

  return {
    C, HOUR, DAY, owner,
    pad, esc, money, fill, keyOf, fromKey, addDays, today, mondayOf, toMin, toHHMM, startOf, clock, fmtTime, fmtRange, fmtDate, fmtStamp, relDay, ago, firstName, rand,
    teacher, room, lesson, price, lessonPrice, base, applyTheme,
    get db() { return db; }, load, save, reset, onChange,
    slot, account, dancer, activeBooking, slotsOn, stateOf, reminders, conflict, vars,
    upsertAccount, addDancer, request, decide, cancel, bookDirect, addSlots, updateSlot, removeSlot, timeOff, send,
  };
})();
