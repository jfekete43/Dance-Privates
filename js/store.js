/*
  Shared data layer (prototype)
  -----------------------------
  Both the public site and the owner dashboard read and write this one "database".
  In the prototype it lives in the browser's localStorage and is seeded with sample
  families and lessons. In the real version these functions become calls to a server
  with the same shapes: teachers, lessons (with their rates), settings, accounts, slots,
  bookings, payouts and outbox (sent messages).

  Jobs a server would run on a timer are done here whenever a page is open:
  sweep() expires requests that weren't answered in time and warns the owner first.
*/
window.DP = (() => {
  const C = window.STUDIO_CONFIG;
  const B = C.booking, M = C.messages;
  const HOUR = 3600e3, DAY = 864e5;

  /* ---------- Formatting helpers ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const round2 = (n) => Math.round(Number(n) * 100) / 100;
  const money = (n) => {
    const v = round2(n);
    return `${v < 0 ? '-' : ''}$${Math.abs(v).toLocaleString('en-US', Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };
  // Fill {placeholders}. Empty ones leave no double spaces; line breaks are kept.
  const fill = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m)).replace(/[ \t]{2,}/g, ' ').replace(/ *\n */g, '\n').trim();
  const clone = (x) => JSON.parse(JSON.stringify(x));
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
  // "Ava Park" -> "Ava P.": how dancers are named in messages to guest teachers.
  const shortName = (n) => { const p = String(n || '').trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1][0]}.` : p[0]; };
  // Repeatable pseudo-random number in [0, 1) for a string, so the sample data is stable.
  const rand = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  };

  let db = null;

  /* ---------- Teachers, rooms, lessons and prices ---------- */
  // Teachers and lessons start from the config, then live in the data so the owner can edit them.
  const ownerId = (C.teachers.find((t) => t.owner) || C.teachers[0]).id;
  const teachers = () => (db && db.teachers) || C.teachers;
  const teacher = (tid) => teachers().find((t) => t.id === tid) || teachers().find((t) => t.id === ownerId);
  const room = (rid) => C.rooms.find((r) => r.id === rid) || { id: rid, name: rid, detail: '' };
  const lessons = () => (db && db.lessons) || C.lessons.map((l) => ({ ...l, rates: [{ from: '', per45: l.per45 }] }));
  const lesson = (lid) => lessons().find((l) => l.id === lid) || lessons()[0];
  // The 45-minute rate in effect on a date: the latest one that has started by then.
  const rateOn = (l, k) => { let r = l.rates[0]; l.rates.forEach((x) => { if (x.from <= k) r = x; }); return r.per45; };
  const rateNow = (l) => rateOn(l, keyOf(today()));
  const nextRate = (l) => { const k = keyOf(today()); return l.rates.find((x) => x.from > k) || null; };
  // List price for a lesson type and length on a date. Other lengths are priced to match, rounded to $5.
  const price = (lid, minutes, k) => Math.round((rateOn(lesson(lid), k || keyOf(today())) * minutes) / 45 / 5) * 5;
  const discountOf = (a) => (a && a.discount && a.discount.pct > 0 ? a.discount : null);
  // What a family pays for a lesson in a time: the list price less their discount.
  function quote(lid, s, a) {
    const list = price(lid, s.minutes, s.date), d = discountOf(a);
    return { list, pct: d ? d.pct : 0, price: d ? round2((list * (100 - d.pct)) / 100) : list };
  }

  function base() {
    const hrs = db ? Number(db.settings.expiryHours) : B.requestExpiryHours;
    return { teacher: C.teacher.firstName, brand: C.teacher.name, phone: C.studio.phone, studio: C.studio.name, street: C.studio.street, email: C.studio.email, cancelHours: B.cancelHours,
      replyWithin: hrs ? `within ${hrs} hours` : `at least ${B.requestCutoffHours} hours before the lesson` };
  }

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
  const KEY = 'dance-privates-v3';
  const id = () => `x${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`;

  const seedTeacher = (t) => ({
    active: true, bio: '', phone: '', email: '', styles: [], role: 'Guest teacher', ...clone(t),
    notify: { nightly: !t.owner, changes: !t.owner, by: 'text', ...(t.notify || {}) },
    pay: t.owner ? { model: 'none', rate: 0 } : { model: 'perLesson', rate: 0, ...(t.pay || {}) },
  });

  function fresh() {
    const d = {
      v: 3, slots: [], bookings: [], accounts: [], outbox: [], payouts: [], session: null, through: null,
      teachers: C.teachers.map(seedTeacher),
      lessons: C.lessons.map(({ per45, ...l }) => ({ ...clone(l), rates: [{ from: '', per45 }] })),
      settings: { expiryHours: B.requestExpiryHours ?? 48, away: null, autoApproveGuests: false },
    };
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
    d.accounts[1].discount = { pct: 10, reason: 'Weekly lessons through May', at: agreed };
    return d;
  }

  // Older saves may miss newer parts of the data.
  function migrate() {
    if (!db.teachers) db.teachers = C.teachers.map(seedTeacher);
    if (!db.lessons) db.lessons = fresh().lessons;
    if (!db.settings) db.settings = fresh().settings;
    if (!db.payouts) db.payouts = [];
  }

  const overlaps = (a, b) => a.date === b.date && a.start < b.start + b.minutes && b.start < a.start + a.minutes;
  // Another time in the same room, or for the same teacher, that overlaps.
  const conflict = (slot0, ignoreId) => db.slots.find((s) => s.id !== ignoreId && overlaps(s, slot0) && (s.room === slot0.room || s.teacher === slot0.teacher));

  function seedBooking(s) {
    const r = rand(`${s.date}|${s.room}|${s.start}`), now = Date.now(), st = startOf(s);
    const ahead = st - now > B.minNoticeHours * HOUR;
    let status = null;
    if (r < C.demo.bookedShare) status = 'approved';
    else if (ahead && r < C.demo.bookedShare + C.demo.requestShare) status = 'requested';
    if (!status) return;
    const acc = db.accounts[Math.floor(rand(`${s.date}${s.start}f`) * db.accounts.length)];
    const dn = acc.dancers[Math.floor(rand(`${s.start}${s.date}d`) * acc.dancers.length)];
    const ls = acc.dancers.length > 1 && rand(`${s.id}duo`) < 0.5 ? 'duo' : db.lessons[Math.floor(rand(`${s.id}l`) * (db.lessons.length - 1))].id;
    const created = status === 'requested' ? new Date(now - (1 + Math.floor(r * 300) % 20) * HOUR) : new Date(Math.min(now, st - 5 * DAY));
    const b = { id: `b${s.id}`, slotId: s.id, status, accountId: acc.id, dancerId: dn.id, lesson: ls, notes: '', created: created.toISOString(), decidedAt: status === 'approved' ? created.toISOString() : null, sample: true };
    priceBooking(b);
    db.bookings.push(b);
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
      const b = { id: `b${s.id}`, slotId: s.id, status: 'requested', accountId: acc.id, dancerId: acc.dancers[0].id, lesson: db.lessons[(i + 1) % db.lessons.length].id,
        notes: ['Competition is in three weeks, want to clean the ending.', 'Could we work on her turn sequence?', ''][i] || '', created: new Date(now - (2 + i * 5) * HOUR).toISOString(), decidedAt: null, sample: true };
      priceBooking(b);
      db.bookings.push(b);
    });
  }

  // Keep the generated schedule rolling: always cover this week plus weeksAhead.
  // A new sample database also gets history back to the start of last month, for pay and lesson history.
  function extend() {
    const start = mondayOf(today()), horizon = addDays(start, B.weeksAhead * 7 - 1), t = today();
    let from = db.through ? addDays(fromKey(db.through), 1) : mondayOf(new Date(t.getFullYear(), t.getMonth() - 1, 1));
    if (db.through && from < start) from = start;
    for (let d = from; d <= horizon; d = addDays(d, 1)) generateDay(d);
    if (!db.through || fromKey(db.through) < horizon) db.through = keyOf(horizon);
    ensureRequests();
  }

  // Sample data: guest teachers were paid every Monday for the week before.
  function seedPayouts() {
    const thisMon = mondayOf(today()), weeks = new Map();
    db.bookings.forEach((b) => {
      const s = slot(b.slotId);
      if (b.status !== 'approved' || !s || s.kind !== 'lesson' || teacher(s.teacher).owner) return;
      const mon = mondayOf(fromKey(s.date));
      if (mon >= thisMon) return;
      const k = `${s.teacher}|${keyOf(mon)}`;
      if (!weeks.has(k)) weeks.set(k, { teacher: s.teacher, mon, items: [] });
      weeks.get(k).items.push({ b: b.id, pay: payOf(b) });
    });
    weeks.forEach((w) => {
      const at = addDays(w.mon, 7); at.setHours(10);
      db.payouts.push({ id: `p${w.teacher}${keyOf(w.mon)}`, teacher: w.teacher, at: new Date(Math.min(+at, Date.now())).toISOString(), from: keyOf(w.mon), to: keyOf(addDays(w.mon, 6)),
        items: w.items, amount: round2(w.items.reduce((x, i) => x + i.pay, 0)), sample: true });
    });
  }

  function load() {
    db = null;
    try {
      const p = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (p && p.v === 3 && Array.isArray(p.slots)) db = p;
    } catch (e) { /* storage blocked: keep data in memory for this visit */ }
    const isNew = !db;
    if (isNew) db = fresh();
    migrate();
    sweep();
    extend();
    if (isNew) seedPayouts();
    save();
    return db;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* ignore */ } }
  function reset() { db = fresh(); extend(); seedPayouts(); save(); }
  // Reload when the other page (site or dashboard) changes the data in another tab.
  function onChange(cb) { window.addEventListener('storage', (e) => { if (e.key === KEY) { load(); cb(); } }); }

  /* ---------- Queries ---------- */
  const slot = (sid) => db.slots.find((s) => s.id === sid);
  const account = (aid) => db.accounts.find((a) => a.id === aid);
  const dancer = (acc, did) => (acc ? acc.dancers.find((x) => x.id === did) : null);
  const activeBooking = (sid) => db.bookings.find((b) => b.slotId === sid && (b.status === 'requested' || b.status === 'approved'));
  const slotsOn = (k) => db.slots.filter((s) => s.date === k).sort((a, b) => a.start - b.start || a.room.localeCompare(b.room));
  // Each booking keeps the price it was booked at, so later rate changes don't touch it.
  const lessonPrice = (b) => (b.price != null ? b.price : quote(b.lesson, slot(b.slotId) || { minutes: 45, date: '' }, account(b.accountId)).price);
  function priceBooking(b) {
    const q = quote(b.lesson, slot(b.slotId), account(b.accountId));
    b.list = q.list; b.price = q.price; b.discountPct = q.pct;
  }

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

  /* ---------- Time away and request expiry ---------- */
  // The owner's away period, from the first day away to the day back. Null once it's over.
  function away() {
    const a = db.settings.away;
    if (!a || !a.from || !a.back) return null;
    const from = fromKey(a.from), back = fromKey(a.back);
    if (back <= from || +back <= Date.now()) return null;
    return { from, back, note: a.note || '', now: Date.now() >= +from };
  }

  // When an unanswered request expires. If it would run out while the owner is away, it waits
  // until they're back (counted from 9 am that day) plus the usual time. It never waits past
  // shortly before the lesson.
  function deadline(b) {
    const s = slot(b.slotId);
    if (!s) return null;
    const hrs = Number(db.settings.expiryHours) || 0, created = +new Date(b.created);
    const cut = +startOf(s) - (B.requestCutoffHours ?? 3) * HOUR;
    let at = hrs ? created + hrs * HOUR : cut, held = false;
    const a = db.settings.away;
    if (hrs && a && a.from && a.back) {
      const from = +fromKey(a.from), back = +fromKey(a.back) + 9 * HOUR;
      if (back > from && created < back && at > from && back + hrs * HOUR > at) { at = back + hrs * HOUR; held = true; }
    }
    if (b.holdTo && +new Date(b.holdTo) > at) at = +new Date(b.holdTo);
    const capped = at > cut;
    if (capped) at = cut;
    return { at: new Date(at), held, capped };
  }

  // Expire requests whose time is up, and text the owner once before one expires.
  function sweep() {
    const now = Date.now(), a = away();
    let changed = false;
    db.bookings.forEach((b) => {
      if (b.status !== 'requested') return;
      const dl = deadline(b);
      if (!dl) return;
      if (now >= +dl.at) {
        b.status = 'expired'; b.decidedAt = dl.at.toISOString(); notify(b, 'expired'); changed = true;
      } else if (!b.warned && +dl.at - now <= (B.expiryWarningHours ?? 6) * HOUR && !(a && a.now)) {
        b.warned = true; tellOwner(b, 'ownerExpiring', { expires: fmtStamp(dl.at) }); changed = true;
      }
    });
    return changed;
  }

  function saveSettings(next) {
    // Requests on hold for an away period that is changed or ended early keep the usual
    // time from now to be answered, so none expire the moment the owner is back.
    const hrs = Number(next.expiryHours ?? db.settings.expiryHours) || B.requestExpiryHours || 48, now = Date.now();
    db.bookings.forEach((b) => {
      if (b.status !== 'requested') return;
      const dl = deadline(b);
      if (dl && dl.held) b.holdTo = new Date(Math.min(+dl.at, now + hrs * HOUR)).toISOString();
    });
    Object.assign(db.settings, next);
    save();
  }

  /* ---------- Messages (the outbox: what would be emailed or texted) ---------- */
  function vars(b, note, s0) {
    const s = s0 || slot(b.slotId), a = account(b.accountId), dn = dancer(a, b.dancerId);
    const dl = b.status === 'requested' ? deadline(b) : null, aw = away();
    return { ...base(), first: firstName(a.name), parent: a.name, dancer: dn ? firstName(dn.name) : 'your dancer', lesson: lesson(b.lesson).name.toLowerCase(),
      day: fmtDate(startOf(s)), time: fmtTime(s.start), with: teacher(s.teacher).short, room: room(s.room).name, minutes: s.minutes, price: money(lessonPrice(b)), note: note || '',
      replyBy: dl ? `by ${fmtStamp(dl.at)}` : 'soon',
      away: aw && (aw.now || (dl && dl.held)) ? `${C.teacher.firstName} is away and back on ${fmtDate(aw.back)}.` : '' };
  }

  // Reminders the system would send: one per confirmed upcoming lesson.
  function reminders() {
    const now = Date.now();
    return db.bookings.filter((b) => b.status === 'approved' && slot(b.slotId) && startOf(slot(b.slotId)) > now).map((b) => {
      const s = slot(b.slotId), a = account(b.accountId);
      return { b, s, a, at: new Date(startOf(s) - M.reminderHoursBefore * HOUR), channels: a.sms ? ['email', 'text'] : ['email'] };
    }).sort((x, y) => x.at - y.at);
  }

  function send(channel, to, toName, subject, body) {
    db.outbox.push({ id: id(), at: new Date().toISOString(), channel, to, toName, subject: subject || '', body });
  }
  function notify(b, kind, note) {
    const t = M[kind], a = account(b.accountId);
    if (!t || !a) return;
    const v = vars(b, note);
    if (t.body) send('email', a.email, a.name, fill(t.subject, v), fill(t.body, v));
    if (t.sms && a.sms) send('text', a.phone, a.name, '', fill(t.sms, v));
  }
  const tellOwner = (b, kind, extra) => send('text', C.studio.phone, C.teacher.name, '', fill(M[kind], { ...vars(b), ...extra }));

  // Guest teachers: a text and/or email when one of their lessons is booked, moved or cancelled.
  const wants = (t, ch) => { const by = (t.notify && t.notify.by) || 'text'; return (by === 'both' || by === ch) && !!(ch === 'text' ? t.phone : t.email); };
  function tvars(b, t, s0) {
    const a = account(b.accountId), dn = dancer(a, b.dancerId);
    return { ...vars(b, '', s0), tfirst: firstName(t.name), dancer: dn ? shortName(dn.name) : 'a dancer' };
  }
  function sendTeacher(t, tpl, v) {
    if (wants(t, 'text') && tpl.sms) send('text', t.phone, t.name, '', fill(tpl.sms, v));
    if (wants(t, 'email') && tpl.body) send('email', t.email, t.name, fill(tpl.subject, v), fill(tpl.body, v));
  }
  function tellTeacher(b, kind, t0, s0) {
    const t = t0 || teacher((s0 || slot(b.slotId)).teacher);
    if (!t || t.owner || !t.notify || !t.notify.changes) return;
    sendTeacher(t, M[kind], tvars(b, t, s0));
  }

  // A guest teacher's confirmed lessons on a day, and the nightly schedule texts coming up.
  const teacherDay = (tid, k) => slotsOn(k).filter((s) => s.teacher === tid && s.kind === 'lesson').map((s) => ({ s, b: activeBooking(s.id) })).filter((x) => x.b && x.b.status === 'approved');
  const dayList = (rows, sep) => rows.map(({ s, b }) => {
    const dn = dancer(account(b.accountId), b.dancerId);
    return `${fmtTime(s.start)} ${dn ? shortName(dn.name) : 'Dancer'}, ${lesson(b.lesson).name.toLowerCase()}, ${s.minutes} min, ${room(s.room).name}`;
  }).join(sep);
  function teacherSchedules(days = 7) {
    const [h, m] = String(M.teacherScheduleAt || '19:00').split(':').map(Number), now = Date.now(), out = [];
    teachers().filter((t) => !t.owner && t.notify && t.notify.nightly).forEach((t) => {
      const channels = ['text', 'email'].filter((c) => wants(t, c));
      if (!channels.length) return;
      for (let i = 0; i <= days; i++) {
        const d = addDays(today(), i), rows = teacherDay(t.id, keyOf(d));
        const at = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1, h, m || 0);
        if (!rows.length || at < now) continue;
        const v = { ...base(), tfirst: firstName(t.name), day: fmtDate(d), list: dayList(rows, '; ') };
        out.push({ t, d, at, rows, channels, text: fill(channels.includes('text') ? M.teacherNightly.sms : M.teacherNightly.body, v) });
      }
    });
    return out.sort((x, y) => x.at - y.at);
  }

  /* ---------- Teacher pay ---------- */
  const PAY = {
    perLesson: { label: 'A set amount per lesson', unit: '$ per lesson' },
    perHour: { label: 'An hourly rate', unit: '$ per hour' },
    percent: { label: 'A share of the lesson price', unit: '% of the price' },
    roomFee: { label: 'Keeps the lesson price, pays a room fee', unit: '$ room fee per hour' },
    none: { label: 'Not paid through the studio', unit: '' },
  };
  function payText(t) {
    const p = t.pay || {}, r = Number(p.rate) || 0;
    switch (p.model) {
      case 'perLesson': return `${money(r)} per lesson`;
      case 'perHour': return `${money(r)} an hour`;
      case 'percent': return `${r}% of the lesson price`;
      case 'roomFee': return `Keeps the lesson price, less a ${money(r)} an hour room fee`;
      default: return t.owner ? 'Owner' : PAY.none.label;
    }
  }
  // What the teacher earns for one taught lesson, under their current pay setting.
  function payOf(b, t0) {
    const s = slot(b.slotId), t = t0 || teacher(s.teacher), p = t.pay || {}, r = Number(p.rate) || 0, h = s.minutes / 60, fee = lessonPrice(b);
    switch (p.model) {
      case 'perLesson': return round2(r);
      case 'perHour': return round2(r * h);
      case 'percent': return round2((fee * r) / 100);
      case 'roomFee': return round2(fee - r * h);
      default: return 0;
    }
  }
  function paidMap() {
    const m = new Map();
    db.payouts.forEach((p) => p.items.forEach((i) => m.set(i.b, { p, pay: i.pay })));
    return m;
  }
  // Per teacher, for dates fromK to toK: lessons taught (paid or owed) and lessons still to come.
  // Paid lessons keep the amount recorded when they were paid.
  function payReport(fromK, toK) {
    const now = Date.now(), paid = paidMap(), rows = new Map(teachers().map((t) => [t.id, { t, taught: [], upcoming: [] }]));
    db.bookings.forEach((b) => {
      const s = slot(b.slotId);
      if (b.status !== 'approved' || !s || s.kind !== 'lesson' || s.date < fromK || s.date > toK) return;
      const r = rows.get(s.teacher);
      if (!r) return;
      const pd = paid.get(b.id), done = +startOf(s) + s.minutes * 60e3 <= now;
      (done ? r.taught : r.upcoming).push({ b, s, fee: lessonPrice(b), pay: pd ? pd.pay : payOf(b, r.t), paid: pd ? pd.p : null });
    });
    const sum = (l, k) => round2(l.reduce((x, i) => x + i[k], 0));
    return [...rows.values()].map((r) => {
      r.taught.sort((x, y) => startOf(x.s) - startOf(y.s));
      r.upcoming.sort((x, y) => startOf(x.s) - startOf(y.s));
      return { ...r, fees: sum(r.taught, 'fee'), pay: sum(r.taught, 'pay'), owed: sum(r.taught.filter((i) => !i.paid), 'pay'), upcomingFees: sum(r.upcoming, 'fee'), upcomingPay: sum(r.upcoming, 'pay') };
    });
  }
  function markPaid(tid, fromK, toK) {
    const r = payReport(fromK, toK).find((x) => x.t.id === tid), items = r ? r.taught.filter((i) => !i.paid) : [];
    if (!items.length) return null;
    const p = { id: id(), teacher: tid, at: new Date().toISOString(), from: fromK, to: toK, items: items.map((i) => ({ b: i.b.id, pay: i.pay })), amount: round2(items.reduce((x, i) => x + i.pay, 0)) };
    db.payouts.push(p);
    save();
    return p;
  }

  /* ---------- Changes ---------- */
  function upsertAccount(data) {
    let a = db.accounts.find((x) => x.email === data.email);
    if (!a) { a = { id: id(), created: new Date().toISOString(), dancers: [], sms: false, ...data }; db.accounts.push(a); }
    else Object.assign(a, data);
    return a;
  }
  function addDancer(a, d) { const x = { id: id(), notes: '', ownerNotes: '', ...d }; a.dancers.push(x); return x; }

  // A family asks for a time. While the owner is away, times with a guest teacher can be confirmed straight away.
  function request({ slotId, accountId, dancerId, lessonId, notes }) {
    const s = slot(slotId);
    if (!s || stateOf(s).s !== 'open') return { error: 'Sorry, that time is no longer open. Please pick another.' };
    const aw = away(), auto = !!(db.settings.autoApproveGuests && aw && aw.now && !teacher(s.teacher).owner), now = new Date().toISOString();
    const b = { id: id(), slotId, status: auto ? 'approved' : 'requested', accountId, dancerId, lesson: lessonId, notes: notes || '', created: now, decidedAt: auto ? now : null };
    if (auto) b.auto = true;
    priceBooking(b);
    db.bookings.push(b);
    if (auto) { notify(b, 'approved'); tellTeacher(b, 'teacherBooked'); tellOwner(b, 'ownerAutoApproved'); }
    else { notify(b, 'requestReceived'); tellOwner(b, 'ownerNewRequest'); }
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
    if (approve) tellTeacher(b, 'teacherBooked');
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
    if (!wasRequest) tellTeacher(b, 'teacherCancelled');
    save();
  }

  function bookDirect({ slotId, accountId, dancerId, lessonId, notifyFamily }) {
    const s = slot(slotId);
    if (!s || activeBooking(slotId)) return { error: 'That time already has a booking.' };
    const b = { id: id(), slotId, status: 'approved', accountId, dancerId, lesson: lessonId, notes: '', created: new Date().toISOString(), decidedAt: new Date().toISOString(), byOwner: true };
    priceBooking(b);
    db.bookings.push(b);
    if (notifyFamily) notify(b, 'approved');
    tellTeacher(b, 'teacherBooked');
    save();
    return { b };
  }

  // Change the lesson type of a booking; it's priced again.
  function setLesson(bid, lid) {
    const b = db.bookings.find((x) => x.id === bid);
    if (!b || b.lesson === lid) return;
    b.lesson = lid;
    priceBooking(b);
    save();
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
    const before = { ...s }, moved = ['date', 'start', 'minutes', 'room', 'teacher'].some((k) => next[k] !== s[k]);
    Object.assign(s, changes);
    const b = activeBooking(sid);
    if (b && s.minutes !== before.minutes) priceBooking(b);
    if (b && moved && b.status === 'approved') {
      if (notifyFamily) notify(b, 'changed');
      if (before.teacher !== s.teacher) { tellTeacher(b, 'teacherCancelled', teacher(before.teacher), before); tellTeacher(b, 'teacherBooked'); }
      else tellTeacher(b, 'teacherChanged');
    }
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

  // Add or edit a teacher. New ones get an id made from their name.
  function saveTeacher(data) {
    let t = data.id ? db.teachers.find((x) => x.id === data.id) : null;
    if (!t) {
      const slug = String(data.name || '').toLowerCase().replace(/[^a-z]+/g, '').slice(0, 12) || 'teacher';
      let tid = slug, n = 2;
      while (db.teachers.some((x) => x.id === tid)) tid = `${slug}${n++}`;
      t = seedTeacher({ id: tid });
      db.teachers.push(t);
    }
    const { id: ignore, owner: ignore2, ...rest } = data;
    Object.assign(t, rest);
    save();
    return t;
  }

  // New 45-minute rate for a lesson type, from a date (today or later). Bookings made before keep their price.
  function setRate(lid, per45, fromK) {
    const l = lesson(lid), k = fromK && fromK > keyOf(today()) ? fromK : keyOf(today());
    l.rates = l.rates.filter((r) => r.from < k);
    l.rates.push({ from: k, per45: Number(per45) });
    save();
  }
  function dropNextRate(lid) {
    const l = lesson(lid), k = keyOf(today());
    l.rates = l.rates.filter((r) => r.from <= k);
    save();
  }

  // A family's standing discount. Optionally re-price their upcoming lessons too.
  function setDiscount(aid, pct, reason, applyUpcoming) {
    const a = account(aid), now = Date.now();
    pct = Math.max(0, Math.min(100, Number(pct) || 0));
    a.discount = pct ? { pct, reason: reason || '', at: new Date().toISOString() } : null;
    let n = 0;
    if (applyUpcoming) {
      db.bookings.forEach((b) => {
        const s = slot(b.slotId);
        if (b.accountId !== aid || !['requested', 'approved'].includes(b.status) || !s || startOf(s) <= now) return;
        const list = b.list != null ? b.list : price(b.lesson, s.minutes, s.date);
        b.list = list; b.discountPct = pct; b.price = round2((list * (100 - pct)) / 100);
        n++;
      });
    }
    save();
    return n;
  }

  return {
    C, HOUR, DAY, PAY,
    get owner() { return teacher(ownerId); },
    get base() { return base(); },
    pad, esc, money, round2, fill, keyOf, fromKey, addDays, today, mondayOf, toMin, toHHMM, startOf, clock, fmtTime, fmtRange, fmtDate, fmtStamp, relDay, ago, firstName, shortName, rand,
    teachers, teacher, room, lessons, lesson, rateNow, nextRate, price, quote, discountOf, lessonPrice, applyTheme,
    get db() { return db; }, load, save, reset, onChange,
    slot, account, dancer, activeBooking, slotsOn, stateOf, reminders, conflict, vars,
    away, deadline, sweep: () => { const c = sweep(); if (c) save(); return c; }, saveSettings,
    teacherSchedules, teacherDay, payText, payOf, payReport, markPaid,
    upsertAccount, addDancer, request, decide, cancel, bookDirect, setLesson, addSlots, updateSlot, removeSlot, timeOff, send,
    saveTeacher, setRate, dropNextRate, setDiscount,
  };
})();
