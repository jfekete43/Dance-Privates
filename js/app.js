/*
  Dance Privates prototype
  ------------------------
  Renders the teacher's page from js/config.js, generates a sample schedule,
  and runs a fake booking flow. Nothing leaves the browser: accounts and
  bookings are kept in localStorage so the demo feels real when you click around.
*/
{
  const C = window.STUDIO_CONFIG;
  const T = C.teacher, S = C.studio, B = C.booking, R = C.rooms;
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => '$' + Number(n).toLocaleString('en-US');
  const fill = (tpl, vars) => String(tpl).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  const base = { teacher: T.firstName, phone: S.phone, studio: S.name, street: S.street, email: S.email, cancelHours: B.cancelHours };
  const HOUR = 3600e3;

  /* ---------- Saved demo state (this browser only) ---------- */
  const KEY = 'dance-privates-demo-v1';
  let store = { user: null, accounts: [], bookings: [] };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (saved && Array.isArray(saved.bookings)) store = { user: saved.user || null, accounts: saved.accounts || [], bookings: saved.bookings };
  } catch (e) { /* storage blocked: the demo still works for this visit */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* ignore */ } };

  /* ---------- Dates (always local time) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromKey = (k) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const startOf = (k, t) => { const d = fromKey(k); return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, t); };
  const today = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const mondayOf = (d) => addDays(d, -((d.getDay() + 6) % 7));
  const clock = (t) => { const h = Math.floor(t / 60) % 24; return { hm: `${h % 12 || 12}:${pad(t % 60)}`, ap: h < 12 ? 'am' : 'pm' }; };
  const fmtTime = (t) => { const c = clock(t); return `${c.hm} ${c.ap}`; };
  const fmtDate = (d, long) => d.toLocaleDateString('en-US', long ? { weekday: 'long', month: 'long', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' });
  const fmtStamp = (d) => `${fmtDate(d)} at ${fmtTime(d.getHours() * 60 + d.getMinutes())}`;
  const relDay = (d) => { const diff = Math.round((d - today()) / 864e5); return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : fmtDate(d, true); };
  const roomName = (id) => (R.find((r) => r.id === id) || { name: id }).name;
  const lessonOf = (id) => C.lessons.find((l) => l.id === id) || C.lessons[0];
  const firstName = (u) => String(u.name).trim().split(/\s+/)[0];

  // Repeatable pseudo-random number in [0, 1) for a string, so sample bookings stay put between visits.
  const rand = (s) => {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  };

  /* ---------- Schedule model ----------
     For one day, returns a row per start time with a cell per room:
     open | booked | mine | class | busy (teacher is in another room) | closed (too soon) | none (room not open) */
  function dayModel(k) {
    const d = fromKey(k), dow = d.getDay(), now = new Date(), slot = B.slotMinutes;
    const horizon = addDays(today(), B.weeksAhead * 7);
    const open = {}, times = new Set();
    R.forEach((r) => {
      const h = C.hours[r.id] && C.hours[r.id][dow];
      if (!h) return;
      open[r.id] = [h[0] * 60, h[1] * 60];
      for (let t = h[0] * 60; t + slot <= h[1] * 60; t += slot) times.add(t);
    });
    const blocks = C.blocks.filter((b) => b.day === dow);
    blocks.forEach((b) => times.add(b.start * 60));

    const rows = [...times].sort((a, b) => a - b).map((t) => {
      const cells = {};
      R.forEach((r) => { cells[r.id] = open[r.id] && t >= open[r.id][0] && t + slot <= open[r.id][1] ? { s: 'open' } : { s: 'none' }; });
      let teacherBusy = false;
      const occupy = (roomId, cell) => {
        cells[roomId] = cell;
        if (!B.oneTeacherAtATime) return;
        teacherBusy = true;
        R.forEach((r) => { if (r.id !== roomId && cells[r.id].s === 'open') cells[r.id] = { s: 'busy', where: roomName(roomId) }; });
      };
      blocks.filter((b) => b.start * 60 === t).forEach((b) => occupy(b.room, { s: 'class', label: b.label }));
      store.bookings.filter((b) => b.date === k && b.time === t && cells[b.room])
        .forEach((b) => occupy(b.room, { s: store.user && b.email === store.user.email ? 'mine' : 'booked' }));
      if (B.oneTeacherAtATime) {
        const free = R.filter((r) => cells[r.id].s === 'open');
        if (!teacherBusy && free.length && rand(`${k}|${t}`) < C.demo.bookedShare) occupy(free[Math.floor(rand(`${t}|${k}`) * free.length)].id, { s: 'booked' });
      } else {
        R.forEach((r) => { if (cells[r.id].s === 'open' && rand(`${k}|${t}|${r.id}`) < C.demo.bookedShare) cells[r.id] = { s: 'booked' }; });
      }
      const start = startOf(k, t);
      if (start - now < B.minNoticeHours * HOUR || d >= horizon) R.forEach((r) => { if (cells[r.id].s === 'open') cells[r.id] = { s: 'closed' }; });
      return { t, start, cells, past: start < now };
    });
    return { k, d, rows, open: rows.filter((row) => R.some((r) => row.cells[r.id].s === 'open')).length };
  }

  /* ---------- Static content from config ---------- */
  function renderStatic() {
    document.title = C.site.title || document.title;
    $('#notice').textContent = C.site.sampleNotice || '';
    $('#brand').textContent = T.name;
    $('#hName').textContent = T.name;
    $('#hLede').textContent = T.lede;
    const minPrice = Math.min(...C.lessons.map((l) => l.price));
    const hero = [['Lessons from', `${money(minPrice)} for ${B.slotMinutes} min`], ['Where', S.name], ['Reminders', 'Text and email']];
    $('#hFacts').innerHTML = hero.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');

    const p = $('#portrait');
    if (T.photo) { p.classList.add('photo'); p.innerHTML = `<img src="${esc(T.photo)}" alt="${esc(T.name)}">`; }
    else { p.innerHTML = `<span aria-hidden="true">${esc(T.initials)}</span>`; p.setAttribute('role', 'img'); p.setAttribute('aria-label', `${T.name} monogram`); }
    $('#aboutTitle').textContent = `About ${T.firstName}`;
    $('#bio').innerHTML = T.bio.map((x) => `<p>${esc(fill(x, base))}</p>`).join('');
    $('#facts').innerHTML = T.facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');
    $('#styles').innerHTML = T.styles.map((s) => `<li>${esc(s)}</li>`).join('');

    $('#menu').innerHTML = C.lessons.map((l) => `<li><h3>${esc(l.name)}</h3><span class="lead" aria-hidden="true"></span><span class="price">${money(l.price)}</span><p>${esc(l.desc)} <span class="dur">${l.minutes} min</span></p></li>`).join('');
    $('#pay').textContent = C.payment;

    $('#before').innerHTML = C.policies.before.map((x) => `<li>${esc(fill(x, base))}</li>`).join('');
    $('#cancelList').innerHTML = C.policies.cancel.map((x) => `<li>${esc(fill(x, base))}</li>`).join('');

    const tel = S.phone.replace(/[^\d+]/g, '');
    const contact = `<a href="tel:${esc(tel)}">${esc(S.phone)}</a><br><a href="mailto:${esc(S.email)}">${esc(S.email)}</a>`;
    $('#addr').innerHTML = `<b>${esc(S.name)}</b><br>${esc(S.street)}<br>${esc(S.city)}`;
    $('#parking').textContent = S.parking;
    $('#contact').innerHTML = contact;
    const plan = $('#plan');
    plan.style.gridTemplateColumns = R.map((r) => `minmax(0, ${r.sqft || 1}fr)`).join(' ');
    plan.innerHTML = R.map((r) => `<div class="room"><b>${esc(r.name)}</b><span>${esc(r.detail)}</span>${r.sqft ? `<span>${Number(r.sqft).toLocaleString('en-US')} sq ft</span>` : ''}</div>`).join('')
      + '<div class="lobby"><b>Lobby</b><span>Shoe benches and cubbies</span></div>';

    $('#ftName').textContent = T.name;
    $('#ftAddr').innerHTML = `${esc(S.name)}<br>${esc(S.street)}, ${esc(S.city)}`;
    $('#ftContact').innerHTML = contact;
    $('#yr').textContent = new Date().getFullYear();
    $('#ftCopy').textContent = T.name;
    $('#smsFine').textContent = `Choosing text reminders means you agree to get appointment texts from ${T.name}. Message and data rates may apply. Reply STOP to opt out.`;
    $('#notesLabel').textContent = `Anything ${T.firstName} should know?`;
  }

  /* ---------- Hero: next open lesson ---------- */
  function renderNext() {
    let found = null, week = 0;
    for (let i = 0; i < B.weeksAhead * 7; i++) {
      const m = dayModel(keyOf(addDays(today(), i)));
      if (i < 7) week += m.open;
      if (!found) {
        const row = m.rows.find((r) => R.some((x) => r.cells[x.id].s === 'open'));
        if (row) found = { m, row, room: R.find((x) => row.cells[x.id].s === 'open') };
      }
      if (found && i >= 6) break;
    }
    const box = $('#next');
    if (!found) {
      box.innerHTML = `<p class="next-label">Next open lesson</p><p class="next-day">Fully booked</p><p>Every time in the next ${B.weeksAhead} weeks is taken. Call ${esc(S.phone)} to join the waitlist.</p>`;
      return;
    }
    const more = week - 1;
    box.innerHTML = `<p class="next-label">Next open lesson</p>
      <p class="next-day">${esc(relDay(found.m.d))}</p>
      <p class="next-time">${fmtTime(found.row.t)} <span>in ${esc(found.room.name)}</span></p>
      <button class="btn red block" type="button" data-slot="${found.m.k}|${found.row.t}|${esc(found.room.id)}">Book this time</button>
      <p class="next-more">${more > 0 ? `${more} more open ${more === 1 ? 'time' : 'times'} in the next 7 days. ` : ''}<a href="#schedule">See the schedule</a></p>`;
  }

  /* ---------- Schedule ---------- */
  let wk = 0, sel = null;
  const rangeLabel = (mon) => {
    const sun = addDays(mon, 6), md = { month: 'short', day: 'numeric' };
    return `${mon.toLocaleDateString('en-US', md)} – ${sun.getMonth() === mon.getMonth() ? sun.getDate() : sun.toLocaleDateString('en-US', md)}`;
  };

  function dayButton(m) {
    const past = m.d < today();
    const note = past ? 'Past' : !m.rows.length ? 'Off' : m.open ? `${m.open} open` : 'Full';
    const cls = ['day', m.k === sel && 'on', past && 'past', (past || !m.open) && 'none'].filter(Boolean).join(' ');
    return `<button type="button" class="${cls}" data-day="${m.k}" aria-pressed="${m.k === sel}" aria-label="${esc(fmtDate(m.d, true))}, ${note}">
      <span>${m.d.toLocaleDateString('en-US', { weekday: 'short' })}</span><b>${m.d.getDate()}</b><small>${note}</small></button>`;
  }

  function cell(k, t, room, c) {
    switch (c.s) {
      case 'open': return `<button type="button" class="book" data-slot="${k}|${t}|${esc(room.id)}" aria-label="Book ${fmtTime(t)} in ${esc(room.name)}">Book</button>`;
      case 'mine': return '<span class="tag mine">Your lesson</span>';
      case 'booked': return '<span class="tag booked">Booked</span>';
      case 'class': return `<span class="tag cls">${esc(c.label)}</span>`;
      case 'busy': return `<span class="tag busy">${esc(T.firstName)} is in ${esc(c.where)}</span>`;
      case 'closed': return '<span class="tag booked">Closed</span>';
      default: return '<span class="tag none" aria-label="Room not open">–</span>';
    }
  }

  function gridHTML(m) {
    if (!m.rows.length) return `<p class="empty">No lessons on ${esc(fmtDate(m.d, true))}. It's ${esc(T.firstName)}'s day off.</p>`;
    const head = `<div class="g-row g-head"><span></span>${R.map((r) => `<span><b>${esc(r.name)}</b><small>${esc(r.detail)}</small></span>`).join('')}</div>`;
    return head + m.rows.map((row) => {
      const c = clock(row.t);
      return `<div class="g-row${row.past ? ' past' : ''}"><div class="tm">${c.hm}<small>${c.ap}</small></div>${R.map((r) => `<div>${cell(m.k, row.t, r, row.cells[r.id])}</div>`).join('')}</div>`;
    }).join('');
  }

  function renderSchedule() {
    const t0 = today(), mon = addDays(mondayOf(t0), wk * 7);
    const days = Array.from({ length: 7 }, (_, i) => dayModel(keyOf(addDays(mon, i))));
    if (!days.some((d) => d.k === sel)) sel = (days.find((d) => d.d >= t0 && d.open) || days.find((d) => d.d >= t0) || days[0]).k;
    $('#wkLabel').innerHTML = `<b>${wk === 0 ? 'This week' : wk === 1 ? 'Next week' : `In ${wk} weeks`}</b><span>${rangeLabel(mon)}</span>`;
    $('#prevWk').disabled = wk <= 0;
    $('#nextWk').disabled = wk >= B.weeksAhead - 1;
    const strip = $('#days');
    strip.innerHTML = days.map(dayButton).join('');
    const on = strip.querySelector('.on');
    if (on && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = Math.max(0, on.offsetLeft - 16);
    const m = days.find((d) => d.k === sel);
    $('#dayTitle').textContent = fmtDate(m.d, true);
    const grid = $('#grid');
    grid.style.setProperty('--n', R.length);
    grid.innerHTML = gridHTML(m);
  }

  /* ---------- Your upcoming lessons ---------- */
  function reminderLine(b) {
    const ch = [b.remind.sms && 'text', b.remind.email && 'email'].filter(Boolean).join(' and ');
    if (!ch) return 'Reminders off';
    const send = new Date(startOf(b.date, b.time) - C.reminders.hoursBefore * HOUR);
    return send < new Date() ? `Reminder sent by ${ch}` : `Reminder by ${ch}, ${fmtStamp(send)}`;
  }

  function renderMine() {
    const u = store.user, box = $('#mine');
    $('#who').hidden = !u;
    if (!u) { box.hidden = true; return; }
    $('#who').textContent = `Hi, ${firstName(u)}`;
    const now = new Date();
    const list = store.bookings.filter((b) => b.email === u.email && startOf(b.date, b.time) > now)
      .sort((a, b) => startOf(a.date, a.time) - startOf(b.date, b.time));
    box.hidden = false;
    box.innerHTML = `<div class="mine-head"><h3>Your upcoming lessons</h3><span>Signed in as ${esc(u.name)} · <button type="button" class="link" data-act="signout">Sign out</button></span></div>`
      + (list.length ? `<ul>${list.map((b) => {
        const st = startOf(b.date, b.time), l = lessonOf(b.lesson);
        const late = st - now < B.cancelHours * HOUR;
        return `<li><div class="when"><b>${esc(fmtDate(st))}</b><small>${fmtTime(b.time)}, ${esc(roomName(b.room))}</small></div>
          <div><b>${esc(l.name)}</b> <span class="muted">${money(l.price)}</span><small>${esc(reminderLine(b))}</small></div>
          <div>${late ? `<small>Inside ${B.cancelHours} hours: call ${esc(S.phone)}</small>` : `<button type="button" class="btn ghost sm" data-cancel="${esc(b.id)}">Cancel</button>`}</div></li>`;
      }).join('')}</ul>` : '<p class="none-yet">No upcoming lessons. Pick an open time below.</p>');
  }

  function cancelBooking(btn) {
    if (btn.dataset.armed) {
      store.bookings = store.bookings.filter((b) => b.id !== btn.dataset.cancel);
      save(); renderAll();
      return;
    }
    btn.dataset.armed = '1'; btn.textContent = 'Tap again to cancel'; btn.classList.add('danger');
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = 'Cancel'; btn.classList.remove('danger'); } }, 4000);
  }

  /* ---------- Booking dialog ---------- */
  const dlg = $('#bk'), form = $('#bkForm'), done = $('#bkDone');
  let pending = null, mode = 'new';

  function renderAcct() {
    const u = store.user;
    $('#acctTabs').hidden = !!u;
    $('#acctNew').hidden = !!u || mode !== 'new';
    $('#acctOld').hidden = !!u || mode !== 'old';
    $('#acctMe').hidden = !u;
    if (u) $('#acctMeText').textContent = `Booking as ${u.name}, ${u.email}`;
    document.querySelectorAll('#acctTabs [data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
  }

  function openBooking(k, t, roomId) {
    pending = { k, t, room: roomId };
    const st = startOf(k, t);
    $('#bkWhen').textContent = `${fmtDate(st, true)}, ${fmtTime(t)}`;
    $('#bkWhere').textContent = `${B.slotMinutes} minutes in ${roomName(roomId)}, ${S.name}`;
    const returning = store.user && store.bookings.some((b) => b.email === store.user.email);
    const pick = returning ? (C.lessons[1] || C.lessons[0]).id : C.lessons[0].id;
    $('#bkLessons').innerHTML = C.lessons.map((l) => `<label class="opt"><input type="radio" name="lesson" value="${esc(l.id)}"${l.id === pick ? ' checked' : ''}>
      <span><b>${esc(l.name)}</b><small>${l.minutes} min</small></span><em>${money(l.price)}</em></label>`).join('');
    $('#fNotes').value = '';
    $('#bkErr').textContent = '';
    renderAcct();
    form.hidden = false; done.hidden = true;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fail = (msg, id) => { $('#bkErr').textContent = msg; if (id) $(id).focus(); };
    let user = store.user, isNew = false;
    if (!user && mode === 'new') {
      const name = $('#fName').value.trim(), email = $('#fEmail').value.trim().toLowerCase(), phone = $('#fPhone').value.trim();
      if (!name) return fail('Please add your name.', '#fName');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Please check your email address.', '#fEmail');
      if (phone.replace(/\D/g, '').length < 10) return fail('Please add a mobile number with the area code.', '#fPhone');
      if ($('#fPw').value.length < 8) return fail('Choose a password of at least 8 characters.', '#fPw');
      if (store.accounts.some((a) => a.email === email)) return fail('That email already has an account. Choose "I have an account".');
      user = { name, email, phone }; isNew = true;
    } else if (!user) {
      const email = $('#lEmail').value.trim().toLowerCase();
      user = store.accounts.find((a) => a.email === email);
      if (!user) return fail('No account with that email in this browser yet. Choose "New here" to make one.', '#lEmail');
    }
    const row = dayModel(pending.k).rows.find((r) => r.t === pending.t);
    if (!row || row.cells[pending.room].s !== 'open') return fail('Sorry, that time is no longer open. Please pick another.');

    const checked = form.querySelector('input[name=lesson]:checked');
    const bk = {
      id: `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`,
      date: pending.k, time: pending.t, room: pending.room,
      lesson: checked ? checked.value : C.lessons[0].id,
      notes: $('#fNotes').value.trim(),
      remind: { sms: $('#rSms').checked, email: $('#rEmail').checked },
      email: user.email, created: new Date().toISOString(),
    };
    if (isNew) store.accounts.push(user);
    store.user = user;
    store.bookings.push(bk);
    save();
    ['#fPw', '#lPw'].forEach((id) => { $(id).value = ''; });
    showDone(bk, user);
    renderAll();
  });

  function showDone(bk, user) {
    const st = startOf(bk.date, bk.time), l = lessonOf(bk.lesson);
    const send = new Date(st - C.reminders.hoursBefore * HOUR);
    const when = send < new Date() ? 'sends right away' : fmtStamp(send);
    const vars = { ...base, first: firstName(user), lesson: l.name.toLowerCase(), day: fmtDate(st), time: fmtTime(bk.time), room: roomName(bk.room) };
    $('#dnTitle').textContent = `You're booked, ${vars.first}.`;
    $('#dnSum').innerHTML = `<dt>Lesson</dt><dd>${esc(l.name)}, ${money(l.price)}</dd>
      <dt>When</dt><dd>${esc(fmtDate(st, true))}, ${fmtTime(bk.time)}–${fmtTime(bk.time + B.slotMinutes)}</dd>
      <dt>Where</dt><dd>${esc(roomName(bk.room))}, ${esc(S.name)}, ${esc(S.street)}</dd>
      <dt>Payment</dt><dd>${esc(C.payment)}</dd>`;
    const parts = [];
    if (bk.remind.sms) parts.push(`<div class="sms"><small>Text to ${esc(user.phone)}, ${esc(when)}</small><p>${esc(fill(C.reminders.sms, vars))}</p></div>`);
    if (bk.remind.email) parts.push(`<div class="mail"><small>Email to ${esc(user.email)}, ${esc(when)}</small><b>${esc(fill(C.reminders.emailSubject, vars))}</b><p>${esc(fill(C.reminders.email, vars))}</p></div>`);
    $('#dnRem').innerHTML = parts.length ? parts.join('') : '<p class="muted">You turned reminders off. This lesson is listed under Your upcoming lessons.</p>';
    form.hidden = true; done.hidden = false;
    dlg.scrollTop = 0;
  }

  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { pending = null; });

  /* ---------- Studio floor picture ---------- */
  const svg = $('#floor');
  let firstDraw = true;
  function drawFloor() {
    const W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    const wall = 12, ph = 24;
    let s = `<defs>
      <linearGradient id="fWood" x1="0" y1="0" x2="1" y2="1"><stop offset="0" style="stop-color:var(--wood1)"/><stop offset="1" style="stop-color:var(--wood2)"/></linearGradient>
      <linearGradient id="fSun" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
      <g id="fFoot"><path d="M0-23C7-23 10-17 10-9 10-2 7 3 6 7L-5 7C-7 2-9-3-9-9-9-17-6-23 0-23Z"/><ellipse cx="0" cy="16" rx="5.5" ry="6.5"/></g>
    </defs><rect width="${W}" height="${H}" fill="url(#fWood)"/>`;
    for (let y = wall + ph, row = 0; y < H + ph; y += ph, row++) {
      s += `<line class="pl" x1="0" x2="${W}" y1="${y}" y2="${y}"/>`;
      for (let x = (row * 173) % 320; x < W; x += 320) s += `<line class="pl" x1="${x}" x2="${x}" y1="${y - ph}" y2="${y}"/>`;
    }
    s += `<path d="M${W * 0.04} ${wall}H${W * 0.3}L${W * 0.46} ${H}H${W * 0.14}Z" fill="url(#fSun)"/>`;
    s += `<path d="M${W * 0.6} ${wall}H${W * 0.72}L${W * 0.84} ${H}H${W * 0.7}Z" fill="url(#fSun)" opacity=".7"/>`;
    s += `<rect class="mir" width="${W}" height="${wall}"/>`;
    for (let x = 20; x < W; x += 160) s += `<path d="M${x + 12} 0h24l-8 ${wall}h-24z" fill="#fff" opacity=".55"/>`;

    // Salsa basic for two partners facing each other: leader below, follower above.
    const k = Math.max(0.72, Math.min(1.15, H / 230));
    const u = 46 * k, gap = 34 * k, dy = 15 * k;
    const yL = H * 0.7, yF = H * 0.36 + wall / 2;
    const counts = [1, 2, 3, 5, 6, 7], move = [-1, 0, 0, 1, 0, 0];
    const pts = [];
    for (let i = 0, x = 26 * k + 10; x < W - 16; i++) {
      const c = i % 6;
      pts.push({ i, x, off: move[c] * dy, n: counts[c], left: i % 2 === 0 });
      x += u + (c === 2 || c === 5 ? gap : 0);
    }
    const trail = (y0) => 'M' + pts.map((p) => `${p.x.toFixed(1)} ${(y0 + p.off).toFixed(1)}`).join('L');
    s += `<path class="tr" stroke="var(--foot)" d="${trail(yL)}"/><path class="tr" stroke="var(--follow)" d="${trail(yF)}"/>`;
    const fs = Math.max(13, Math.round(14 * k));
    pts.forEach((p) => {
      const delay = `style="animation-delay:${p.i * 70}ms"`;
      const sx = p.left ? k : -k, tilt = p.left ? -7 : 7;
      s += `<g transform="translate(${p.x.toFixed(1)} ${(yL + p.off).toFixed(1)}) rotate(${tilt}) scale(${sx} ${k})"><g class="st" ${delay}><use href="#fFoot" class="fl"/></g></g>`;
      s += `<g transform="translate(${p.x.toFixed(1)} ${(yF + p.off).toFixed(1)}) rotate(${180 - tilt}) scale(${-sx} ${k})"><g class="st" ${delay}><use href="#fFoot" class="ff"/></g></g>`;
      s += `<text class="cnt st" ${delay} x="${p.x.toFixed(1)}" y="${(yL + p.off + 36 * k + fs / 2).toFixed(1)}" fill="var(--foot)" font-size="${fs}">${p.n}</text>`;
      s += `<text class="cnt st" ${delay} x="${p.x.toFixed(1)}" y="${(yF + p.off - 34 * k).toFixed(1)}" fill="var(--follow)" font-size="${fs}">${p.n}</text>`;
    });
    if (firstDraw) { svg.classList.add('anim'); setTimeout(() => svg.classList.remove('anim'), 4000); firstDraw = false; }
    svg.innerHTML = s;
  }

  /* ---------- Wiring ---------- */
  function renderAll() { renderNext(); renderMine(); renderSchedule(); }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-slot],[data-day],[data-cancel],[data-act],[data-mode],[data-close]');
    if (!el) return;
    const ds = el.dataset;
    if (ds.slot) { const [k, t, r] = ds.slot.split('|'); openBooking(k, Number(t), r); }
    else if (ds.day) { sel = ds.day; renderSchedule(); }
    else if (ds.cancel) cancelBooking(el);
    else if (ds.mode) { mode = ds.mode; renderAcct(); }
    else if ('close' in ds) dlg.close();
    else if (ds.act === 'signout') { store.user = null; save(); renderAll(); }
    else if (ds.act === 'switch') { store.user = null; mode = 'old'; save(); renderAcct(); renderAll(); }
  });
  $('#prevWk').addEventListener('click', () => { if (wk > 0) { wk--; sel = null; renderSchedule(); } });
  $('#nextWk').addEventListener('click', () => { if (wk < B.weeksAhead - 1) { wk++; sel = null; renderSchedule(); } });
  $('#reset').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (!btn.dataset.armed) {
      btn.dataset.armed = '1'; btn.textContent = 'Click again to erase demo accounts and bookings';
      setTimeout(() => { delete btn.dataset.armed; btn.textContent = 'Reset demo bookings'; }, 4000);
      return;
    }
    store = { user: null, accounts: [], bookings: [] };
    save(); renderAll();
    delete btn.dataset.armed; btn.textContent = 'Demo reset';
  });

  renderStatic();
  renderAll();
  drawFloor();
  const floorObserver = new ResizeObserver(drawFloor);
  floorObserver.observe(svg);
  // Keep "next open" and past times current if the page stays open.
  setInterval(renderAll, 5 * 60e3);
}
