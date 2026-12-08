/*
  Owner dashboard
  ---------------
  Only the owner uses this page. Guest teachers never sign in: the owner assigns
  them to times and can copy their week to send to them.
  Views (by #hash): today, calendar, students, teachers, messages.
*/
{
  const D = window.DP;
  const { C, esc, money, fill, fmtTime, fmtDate, fmtRange, fmtStamp, clock, startOf, keyOf, fromKey, addDays, today, mondayOf, toMin, toHHMM, firstName, ago } = D;
  const B = C.booking, R = C.rooms;
  const $ = (s) => document.querySelector(s);
  D.applyTheme();
  D.load();
  $('#oName').textContent = C.teacher.name;

  /* ---------- Small helpers ---------- */
  const fam = (b) => { const a = D.account(b.accountId); return { a, d: D.dancer(a, b.dancerId) }; };
  const dancerLabel = (d) => (d ? `${d.name}${d.age ? `, ${d.age}` : ''}` : 'Dancer');
  const initials = (n) => n.split(' ').map((w) => w[0]).join('').slice(0, 2);
  const options = (list, cur) => list.map(([v, l]) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(l)}</option>`).join('');
  const lenOpts = (cur) => options([...new Set([...B.lengths, cur])].sort((x, y) => x - y).map((m) => [m, `${m} min`]), cur);
  const roomOpts = (cur) => options(R.map((r) => [r.id, r.name]), cur);
  const teacherOpts = (cur) => options(C.teachers.map((t) => [t.id, t.owner ? `${t.name} (you)` : t.name]), cur);
  const lessonOpts = (cur, minutes) => options(C.lessons.map((l) => [l.id, `${l.name}, ${money(D.price(l.id, minutes))}`]), cur);
  const weekOf = (k) => Math.round((mondayOf(fromKey(k)) - mondayOf(today())) / (7 * D.DAY));
  const weekBounds = (offset) => { const mon = addDays(mondayOf(today()), offset * 7); return [keyOf(mon), keyOf(addDays(mon, 6)), mon]; };
  const isPast = (s) => startOf(s) < Date.now();
  const closeAll = () => document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  const open = (id) => { const d = $(id); if (d.showModal) d.showModal(); else d.setAttribute('open', ''); };

  const toastEl = document.createElement('div');
  toastEl.className = 'toast'; toastEl.setAttribute('role', 'status');
  document.body.append(toastEl);
  let toastTimer;
  const toast = (m) => { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('on'), 3500); };

  // A schedule row: used by Today and Schedule.
  function slotButton(s, withRoom = true) {
    const b = D.activeBooking(s.id), t = D.teacher(s.teacher), c = clock(s.start);
    let what, sub, tag;
    if (s.kind === 'class') { what = s.label; sub = `${s.minutes} min`; tag = '<span class="tag cls">Class</span>'; }
    else if (b) {
      const { d } = fam(b);
      what = dancerLabel(d); sub = `${D.lesson(b.lesson).name}, ${s.minutes} min`;
      tag = b.status === 'approved' ? '<span class="tag mine">Booked</span>' : '<span class="tag minereq">Request</span>';
    } else { what = 'Open'; sub = `${s.minutes} min`; tag = isPast(s) ? '<span class="tag booked">Unbooked</span>' : '<span class="tag held">Open</span>'; }
    return `<li><button type="button" class="oslot${isPast(s) ? ' past' : ''}${!b && s.kind !== 'class' ? ' isopen' : ''}" data-edit="${esc(s.id)}">
      <span class="tm">${c.hm}<small>${c.ap}</small></span>
      <span class="info"><b>${esc(what)}</b><small>${esc(sub)}</small>
        <span class="who"><i class="dot" style="--c:${esc(t.color)}"></i>${esc(t.short)}${withRoom ? `, ${esc(D.room(s.room).name)}` : ''}</span></span>
      ${tag}</button></li>`;
  }

  /* ---------- Views ---------- */
  const VIEWS = ['today', 'calendar', 'students', 'teachers', 'messages'];
  const view = () => { const h = location.hash.slice(1); return VIEWS.includes(h) ? h : 'today'; };
  const requests = () => D.db.bookings.filter((b) => b.status === 'requested' && D.slot(b.slotId))
    .sort((x, y) => startOf(D.slot(x.slotId)) - startOf(D.slot(y.slotId)));

  function render() {
    const v = view();
    VIEWS.forEach((x) => { $(`#v-${x}`).hidden = x !== v; });
    document.querySelectorAll('.o-tabs a').forEach((a) => { if (a.dataset.v === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    const n = requests().length;
    $('#nReq').hidden = !n;
    $('#nReq').textContent = n;
    ({ today: renderToday, calendar: renderCal, students: renderStudents, teachers: renderTeachers, messages: renderMessages })[v]();
  }

  /* Today: key figures, requests waiting, and today's lessons */
  function renderToday() {
    const [a, z] = weekBounds(0);
    const week = D.db.slots.filter((s) => s.date >= a && s.date <= z && s.kind === 'lesson');
    const booked = week.map((s) => D.activeBooking(s.id)).filter((b) => b && b.status === 'approved');
    const openLeft = week.filter((s) => D.stateOf(s).s === 'open').length;
    const reqs = requests();
    const guest = booked.filter((b) => !D.teacher(D.slot(b.slotId).teacher).owner).length;
    const figs = [
      [reqs.length, reqs.length === 1 ? 'Request waiting' : 'Requests waiting'],
      [booked.length, 'Lessons this week'],
      [money(booked.reduce((sum, b) => sum + D.lessonPrice(b), 0)), 'Booked this week'],
      [openLeft, 'Open times left this week'],
      [guest, 'Taught by guest teachers'],
    ];
    $('#stats').innerHTML = figs.map(([n, l]) => `<div><dt>${esc(l)}</dt><dd>${esc(n)}</dd></div>`).join('');

    $('#reqList').innerHTML = reqs.length ? reqs.map((b) => {
      const s = D.slot(b.slotId), { a: acc, d } = fam(b), t = D.teacher(s.teacher);
      return `<article class="rq">
        <div class="rq-when"><b>${esc(fmtDate(startOf(s)))}</b><span>${fmtTime(s.start)}, ${s.minutes} min</span></div>
        <div class="rq-body">
          <b class="rq-name">${esc(dancerLabel(d))}</b>${d && d.studio ? ` <span class="muted">${esc(d.studio)}</span>` : ''}
          <p>${esc(D.lesson(b.lesson).name)}, ${money(D.lessonPrice(b))}, with <i class="dot" style="--c:${esc(t.color)}"></i> ${esc(t.short)} in ${esc(D.room(s.room).name)}</p>
          ${b.notes ? `<p class="quote">${esc(b.notes)}</p>` : ''}
          <small>From ${esc(acc.name)}, ${esc(ago(b.created))}. ${esc(acc.phone)}${acc.waiver ? '' : '. Waiver not signed yet'}</small>
        </div>
        <div class="rq-act">
          <button type="button" class="btn red sm" data-approve="${esc(b.id)}">Approve</button>
          <button type="button" class="btn ghost sm" data-decline="${esc(b.id)}">Decline</button>
          <button type="button" class="link" data-edit="${esc(s.id)}">Change time or teacher</button>
        </div></article>`;
    }).join('') : '<p class="empty">No requests waiting. New ones show up here, and you get a text.</p>';

    let day = today(), list = D.slotsOn(keyOf(day)), label = 'Today';
    for (let i = 1; i < 14 && !list.length; i++) { day = addDays(today(), i); list = D.slotsOn(keyOf(day)); label = 'Next up'; }
    $('#agendaTitle').textContent = `${label}, ${fmtDate(day, true)}`;
    $('#agenda').innerHTML = list.length ? list.map((s) => slotButton(s)).join('') : '<li class="empty">Nothing scheduled in the next two weeks.</li>';
  }

  /* Schedule: one day at a time, a column per room */
  let wk = 0, sel = null;
  function renderCal() {
    const t0 = today(), [, , mon] = weekBounds(wk);
    const days = Array.from({ length: 7 }, (_, i) => { const d = addDays(mon, i), k = keyOf(d); return { d, k, slots: D.slotsOn(k) }; });
    if (!days.some((x) => x.k === sel)) sel = (days.find((x) => x.d >= t0 && x.slots.length) || days.find((x) => x.d >= t0) || days[0]).k;
    const sun = addDays(mon, 6), md = { month: 'short', day: 'numeric' };
    $('#wkLabel').innerHTML = `<b>${wk === 0 ? 'This week' : wk === 1 ? 'Next week' : wk === -1 ? 'Last week' : wk > 0 ? `In ${wk} weeks` : `${-wk} weeks ago`}</b><span>${mon.toLocaleDateString('en-US', md)} – ${sun.toLocaleDateString('en-US', md)}</span>`;
    $('#prevWk').disabled = wk <= -8;
    $('#nextWk').disabled = wk >= 16;
    const strip = $('#days');
    strip.innerHTML = days.map((x) => {
      const lessons = x.slots.filter((s) => s.kind === 'lesson');
      const bk = lessons.filter((s) => { const b = D.activeBooking(s.id); return b && b.status === 'approved'; }).length;
      const rq = lessons.filter((s) => { const b = D.activeBooking(s.id); return b && b.status === 'requested'; }).length;
      const note = rq ? `${rq} ${rq === 1 ? 'request' : 'requests'}` : lessons.length ? `${bk}/${lessons.length} booked` : 'Off';
      const cls = ['day', x.k === sel && 'on', x.d < t0 && 'past', !rq && 'none'].filter(Boolean).join(' ');
      return `<button type="button" class="${cls}" data-day="${x.k}" aria-pressed="${x.k === sel}"><span>${x.d.toLocaleDateString('en-US', { weekday: 'short' })}</span><b>${x.d.getDate()}</b><small>${note}</small></button>`;
    }).join('');
    const on = strip.querySelector('.on');
    if (on && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = Math.max(0, on.offsetLeft - 16);
    const day = days.find((x) => x.k === sel);
    $('#dayTitle').textContent = fmtDate(day.d, true);
    const roomsEl = $('#rooms');
    roomsEl.style.setProperty('--n', R.length);
    roomsEl.innerHTML = R.map((r) => {
      const list = day.slots.filter((s) => s.room === r.id);
      return `<div class="rcol"><div class="rhead"><b>${esc(r.name)}</b><small>${esc(r.detail)}</small></div>
        ${list.length ? `<ul class="olist">${list.map((s) => slotButton(s, false)).join('')}</ul>` : `<p class="empty">Nothing in ${esc(r.name)} this day.</p>`}</div>`;
    }).join('');
  }
  $('#prevWk').addEventListener('click', () => { wk--; sel = null; renderCal(); });
  $('#nextWk').addEventListener('click', () => { wk++; sel = null; renderCal(); });

  /* Students: families, their dancers, waivers, private notes */
  const openFams = new Set();
  function histRow(b) {
    const s = D.slot(b.slotId), t = D.teacher(s.teacher), { d } = fam(b);
    const st = b.status === 'requested' ? 'Request' : isPast(s) ? 'Taught' : 'Booked';
    return `<li><span>${esc(fmtDate(startOf(s)))}, ${fmtTime(s.start)}</span><span>${esc(d ? firstName(d.name) : '')}, ${esc(D.lesson(b.lesson).name)} with ${esc(t.short)}</span><span class="muted">${st}</span></li>`;
  }
  function renderStudents() {
    const q = $('#q').value.trim().toLowerCase(), now = Date.now();
    const fams = D.db.accounts.filter((a) => !q || [a.name, a.email, a.phone, ...a.dancers.map((d) => `${d.name} ${d.studio || ''}`)].join(' ').toLowerCase().includes(q))
      .sort((x, y) => x.name.localeCompare(y.name));
    $('#students').innerHTML = fams.length ? fams.map((a) => {
      const bs = D.db.bookings.filter((b) => b.accountId === a.id && D.slot(b.slotId));
      const when = (b) => startOf(D.slot(b.slotId));
      const up = bs.filter((b) => ['approved', 'requested'].includes(b.status) && when(b) > now).sort((x, y) => when(x) - when(y));
      const past = bs.filter((b) => b.status === 'approved' && when(b) <= now).sort((x, y) => when(y) - when(x));
      const next = up[0];
      return `<details class="fam" data-fam="${esc(a.id)}"${openFams.has(a.id) ? ' open' : ''}><summary>
          <span class="fam-name"><b>${esc(a.name)}</b><small>${esc(a.dancers.map((d) => `${d.name}, ${d.age}`).join('; '))}</small></span>
          <span class="fam-next">${next ? `Next: ${esc(fmtDate(when(next)))}, ${fmtTime(D.slot(next.slotId).start)}` : '<span class="muted">No upcoming lessons</span>'}</span>
          <span class="fam-tags">${a.waiver ? '' : '<span class="tag minereq">Waiver needed</span>'}${a.sms ? '<span class="tag booked">Texts on</span>' : ''}</span>
        </summary>
        <div class="fam-body">
          <p>${esc(a.email)}, ${esc(a.phone)}. ${a.agreedAt ? `Agreed to terms ${esc(fmtDate(new Date(a.agreedAt)))}.` : 'Has not agreed to terms yet.'}
            ${a.waiver ? `Waiver signed by ${esc(a.waiver.name)}, ${esc(fmtDate(new Date(a.waiver.at)))}.` : `Waiver not signed. <button type="button" class="link" data-waiver="${esc(a.id)}">Email the waiver link</button>`}</p>
          ${a.dancers.map((d) => `<div class="field"><label for="n-${esc(d.id)}">Private notes on ${esc(d.name)}${d.studio ? ` (${esc(d.studio)})` : ''}</label>
            <textarea id="n-${esc(d.id)}" rows="2" data-note="${esc(a.id)}|${esc(d.id)}" placeholder="Only you see these">${esc(d.ownerNotes || '')}</textarea></div>`).join('')}
          <h4 class="o-h4">Lessons</h4>
          <ul class="hist">${[...up, ...past.slice(0, 6)].map(histRow).join('') || '<li class="muted">No lessons yet.</li>'}</ul>
        </div></details>`;
    }).join('') : '<p class="empty">No families match that search.</p>';
  }
  $('#q').addEventListener('input', renderStudents);
  document.addEventListener('toggle', (e) => {
    const f = e.target.closest && e.target.closest('[data-fam]');
    if (f) { if (f.open) openFams.add(f.dataset.fam); else openFams.delete(f.dataset.fam); }
  }, true);
  document.addEventListener('change', (e) => {
    const n = e.target.dataset && e.target.dataset.note;
    if (!n) return;
    const [aid, did] = n.split('|'), d = D.dancer(D.account(aid), did);
    if (d) { d.ownerNotes = e.target.value; D.save(); toast('Note saved'); }
  });

  /* Teachers: the owner plus guest teachers, with their week */
  function weekText(t) {
    const [a, z, mon] = weekBounds(0);
    const rows = D.db.slots.filter((s) => s.teacher === t.id && s.date >= a && s.date <= z).sort((x, y) => startOf(x) - startOf(y));
    const lines = rows.map((s) => {
      const b = D.activeBooking(s.id), { d } = b ? fam(b) : {};
      const what = s.kind === 'class' ? s.label : b ? `${d ? d.name : 'Dancer'} (${D.lesson(b.lesson).name}${b.status === 'requested' ? ', not confirmed yet' : ''})` : 'open';
      return `${fmtDate(startOf(s))}, ${fmtRange(s)}, ${D.room(s.room).name}: ${what}`;
    });
    return `${t.name}, week of ${fmtDate(mon)}\n${lines.join('\n') || 'Nothing scheduled.'}\n${C.studio.name}, ${C.studio.street}`;
  }
  function renderTeachers() {
    const [a, z] = weekBounds(0);
    $('#teachers').innerHTML = C.teachers.map((t) => {
      const slots = D.db.slots.filter((s) => s.teacher === t.id && s.date >= a && s.date <= z).sort((x, y) => startOf(x) - startOf(y));
      const lessons = slots.filter((s) => s.kind === 'lesson');
      const booked = lessons.filter((s) => { const b = D.activeBooking(s.id); return b && b.status === 'approved'; });
      const mins = booked.reduce((m, s) => m + s.minutes, 0);
      const rows = slots.filter((s) => s.kind === 'class' || D.activeBooking(s.id));
      return `<article class="tcard">
        <div class="t-head"><span class="mono" style="--c:${esc(t.color)}">${esc(initials(t.name))}</span><div><b>${esc(t.name)}</b><small>${esc(t.role)}. ${esc(t.styles.join(', '))}</small></div></div>
        <dl class="t-stats"><div><dt>Lessons booked</dt><dd>${booked.length}</dd></div><div><dt>Hours</dt><dd>${(mins / 60).toFixed(mins % 60 ? 1 : 0)}</dd></div><div><dt>Still open</dt><dd>${lessons.filter((s) => D.stateOf(s).s === 'open').length}</dd></div></dl>
        <ul class="t-week">${rows.length ? rows.map((s) => {
          const b = D.activeBooking(s.id), { d } = b ? fam(b) : {};
          return `<li><span>${esc(fmtDate(startOf(s)))}, ${fmtTime(s.start)}</span><span>${esc(s.kind === 'class' ? s.label : d ? d.name : '')}${b && b.status === 'requested' ? ' <span class="muted">(request)</span>' : ''}</span></li>`;
        }).join('') : '<li class="muted">Nothing booked this week.</li>'}</ul>
        <button type="button" class="btn ghost sm" data-copy="${esc(t.id)}">Copy ${esc(t.short)}'s week</button>
        <textarea class="copybox" id="cp-${esc(t.id)}" rows="6" readonly hidden aria-label="${esc(t.short)}'s week"></textarea>
      </article>`;
    }).join('');
  }
  async function copyWeek(tid) {
    const t = D.teacher(tid), text = weekText(t), box = $(`#cp-${tid}`);
    try { await navigator.clipboard.writeText(text); toast(`Copied ${t.short}'s week. Paste it into a text or email.`); }
    catch (e) { box.hidden = false; box.value = text; box.select(); toast('Select the text below and copy it.'); }
  }

  /* Messages: reminders coming up, and everything sent */
  function renderMessages() {
    const rem = D.reminders().slice(0, 20);
    $('#remList').innerHTML = rem.length ? rem.map((r) => `<li><div class="m-meta"><b>${esc(r.a.name)}</b><span>${esc(fmtStamp(r.at))}, by ${r.channels.join(' and ')}</span></div>
      <p>${esc(fill(r.a.sms ? C.messages.reminder.sms : C.messages.reminder.body, D.vars(r.b)))}</p></li>`).join('') : '<li class="empty">No confirmed lessons coming up.</li>';
    const sent = D.db.outbox.slice().reverse().slice(0, 60);
    $('#sentList').innerHTML = sent.length ? sent.map((m) => `<li><div class="m-meta"><span class="tag ${m.channel === 'text' ? 'minereq' : 'booked'}">${m.channel === 'text' ? 'Text' : 'Email'}</span><b>${esc(m.toName)}</b><span>${esc(ago(m.at))}</span></div>
      ${m.subject ? `<b class="m-subj">${esc(m.subject)}</b>` : ''}<p>${esc(m.body)}</p></li>`).join('') : '<li class="empty">Nothing sent yet. Approve or decline a request to see the message here.</li>';
  }

  /* ---------- Edit a time ---------- */
  let editing = null;
  function openEdit(sid) {
    const s = D.slot(sid);
    if (!s) return;
    editing = sid;
    const b = D.activeBooking(sid), t = D.teacher(s.teacher);
    $('#edWhen').textContent = `${fmtDate(startOf(s), true)}, ${fmtRange(s)}`;
    $('#edWhere').textContent = `${s.kind === 'class' ? `${s.label}, ` : ''}${t.name} in ${D.room(s.room).name}`;
    $('#eDate').value = s.date;
    $('#eStart').value = toHHMM(s.start);
    $('#eLen').innerHTML = lenOpts(s.minutes);
    $('#eRoom').innerHTML = roomOpts(s.room);
    $('#eTeacher').innerHTML = teacherOpts(s.teacher);
    $('#eLabelWrap').hidden = s.kind !== 'class';
    $('#eLabel').value = s.label || '';
    $('#eNotifyWrap').hidden = !(b && b.status === 'approved');
    $('#eNotify').checked = true;
    const del = $('#eDelete');
    del.hidden = !!b; delete del.dataset.armed; del.textContent = 'Delete this time'; del.classList.remove('danger');
    $('#edErr').textContent = '';
    $('#edBooking').innerHTML = b ? bookingBlock(b, s) : s.kind === 'class' ? '' : bookForm(s);
    open('#edit');
  }

  function bookingBlock(b, s) {
    const { a, d } = fam(b);
    return `<fieldset><legend>${b.status === 'approved' ? 'Booked' : 'Request waiting for you'}</legend>
      <div class="bk-card">
        <b>${esc(dancerLabel(d))}</b>${d && d.studio ? ` <span class="muted">${esc(d.studio)}</span>` : ''}
        <p>${esc(a.name)}, ${esc(a.phone)}, ${esc(a.email)}. Texts ${a.sms ? 'on' : 'off'}. Waiver ${a.waiver ? `signed ${esc(fmtDate(new Date(a.waiver.at)))}` : 'not signed'}.</p>
        ${b.notes ? `<p class="quote">${esc(b.notes)}</p>` : ''}
        ${d && d.ownerNotes ? `<p class="small">Your notes: ${esc(d.ownerNotes)}</p>` : ''}
      </div>
      <div class="field"><label for="eLesson">Lesson</label><select id="eLesson">${lessonOpts(b.lesson, s.minutes)}</select></div>
      <div class="bk-actions">
        ${b.status === 'requested'
    ? `<button type="button" class="btn red sm" data-approve="${esc(b.id)}">Approve</button><button type="button" class="btn ghost sm" data-decline="${esc(b.id)}">Decline</button>`
    : `<button type="button" class="btn ghost sm" data-ocancel="${esc(b.id)}">Cancel this lesson</button>`}
      </div></fieldset>`;
  }

  function bookForm(s) {
    const all = D.db.accounts.flatMap((a) => a.dancers.map((d) => [`${a.id}|${d.id}`, `${d.name} (${a.name})`])).sort((x, y) => x[1].localeCompare(y[1]));
    return `<fieldset><legend>Book a student into this time</legend>
      <div class="grid2"><div class="field"><label for="bkWho">Dancer</label><select id="bkWho"><option value="">Choose a dancer</option>${options(all, '')}</select></div>
      <div class="field"><label for="bkLesson">Lesson</label><select id="bkLesson">${lessonOpts(C.lessons[0].id, s.minutes)}</select></div></div>
      <label class="check"><input type="checkbox" id="bkNotify" checked>Send the family a confirmation</label>
      <div><button type="button" class="btn red sm" id="bkBook">Book this student</button></div></fieldset>`;
  }

  function bookStudent() {
    const who = $('#bkWho').value;
    if (!who) { $('#edErr').textContent = 'Choose a dancer first.'; return; }
    const [accountId, dancerId] = who.split('|');
    const r = D.bookDirect({ slotId: editing, accountId, dancerId, lessonId: $('#bkLesson').value, notifyFamily: $('#bkNotify').checked });
    if (r.error) { $('#edErr').textContent = r.error; return; }
    closeAll(); toast('Booked.'); render();
  }

  $('#eSave').addEventListener('click', () => {
    const s = D.slot(editing);
    if (!s) return;
    if (!$('#eDate').value || !$('#eStart').value) { $('#edErr').textContent = 'Pick a date and a start time.'; return; }
    const changes = { date: $('#eDate').value, start: toMin($('#eStart').value), minutes: Number($('#eLen').value), room: $('#eRoom').value, teacher: $('#eTeacher').value };
    if (s.kind === 'class') changes.label = $('#eLabel').value.trim() || s.label;
    const r = D.updateSlot(editing, changes, $('#eNotify').checked);
    if (r.error) { $('#edErr').textContent = r.error; return; }
    const b = D.activeBooking(editing), ls = $('#eLesson');
    if (b && ls && ls.value !== b.lesson) { b.lesson = ls.value; D.save(); }
    closeAll();
    sel = changes.date; wk = weekOf(changes.date);
    toast(b && b.status === 'approved' && $('#eNotify').checked ? 'Saved. The family has been told about the change.' : 'Saved.');
    render();
  });

  $('#eDelete').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = 'Click again to delete'; btn.classList.add('danger'); return; }
    const r = D.removeSlot(editing);
    if (r.error) { $('#edErr').textContent = r.error; return; }
    closeAll(); toast('Time deleted.'); render();
  });

  function ownerCancel(btn) {
    if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = 'Click again: cancel and tell the family'; btn.classList.add('danger'); return; }
    D.cancel(btn.dataset.ocancel, 'owner', 'Sorry for the change.');
    closeAll(); toast('Lesson cancelled. The family has been told.'); render();
  }

  /* ---------- Approve and decline ---------- */
  let declining = null;
  const quick = ['That time was just taken, sorry.', 'The teacher is not available then after all.', 'New solos need a 60 minute time; please pick one of those.'];
  function openDecline(bid) {
    const b = D.db.bookings.find((x) => x.id === bid);
    if (!b) return;
    declining = bid;
    const s = D.slot(b.slotId), { d } = fam(b);
    $('#dcWhat').textContent = `${dancerLabel(d)}, ${fmtDate(startOf(s))} at ${fmtTime(s.start)}`;
    $('#dcNote').value = '';
    $('#dcQuick').innerHTML = quick.map((q) => `<button type="button" data-quick="${esc(q)}">${esc(q)}</button>`).join('');
    open('#decline');
  }
  $('#dcSend').addEventListener('click', () => {
    D.decide(declining, false, $('#dcNote').value.trim());
    closeAll(); toast('Declined. The family has been told.'); render();
  });

  /* ---------- Add time ---------- */
  let addKind = 'lesson';
  function setKind(k) {
    addKind = k;
    document.querySelectorAll('[data-kind]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.kind === k));
    $('#aLabelWrap').hidden = k !== 'class';
    $('#aUntilWrap').hidden = k === 'class';
  }
  $('#addBtn').addEventListener('click', () => {
    $('#aDate').value = sel || keyOf(today());
    $('#aLen').innerHTML = lenOpts(B.defaultMinutes);
    $('#aRoom').innerHTML = roomOpts(R[0].id);
    $('#aTeacher').innerHTML = teacherOpts(D.owner.id);
    $('#aUntil').value = ''; $('#aRepeat').value = '1'; $('#aLabel').value = ''; $('#adErr').textContent = '';
    setKind('lesson');
    open('#add');
  });
  $('#aSave').addEventListener('click', () => {
    const fail = (m) => { $('#adErr').textContent = m; };
    const date = $('#aDate').value, startS = $('#aStart').value, len = Number($('#aLen').value), weeks = Number($('#aRepeat').value);
    if (!date || !startS) return fail('Pick a date and a start time.');
    if (addKind === 'class' && !$('#aLabel').value.trim()) return fail('Give it a name, like "Team rehearsal".');
    const start = toMin(startS), until = addKind === 'lesson' && $('#aUntil').value ? toMin($('#aUntil').value) : null;
    const starts = [];
    if (until !== null) for (let t = start; t + len <= until; t += len + (B.gapMinutes || 0)) starts.push(t);
    else starts.push(start);
    if (!starts.length) return fail('The end time is before the first lesson would finish.');
    let made = 0; const skipped = [];
    starts.forEach((t) => {
      const r = D.addSlots({ date, start: t, minutes: len, room: $('#aRoom').value, teacher: $('#aTeacher').value, kind: addKind, label: addKind === 'class' ? $('#aLabel').value.trim() : undefined }, weeks);
      made += r.made.length; skipped.push(...r.skipped);
    });
    if (!made) {
      const c = skipped[0].c;
      return fail(`That overlaps ${c.kind === 'class' ? c.label : 'a time'} with ${D.teacher(c.teacher).short} in ${D.room(c.room).name}, ${fmtRange(c)}.`);
    }
    closeAll();
    sel = date; wk = weekOf(date);
    toast(`Added ${made} ${made === 1 ? 'time' : 'times'}.${skipped.length ? ` Skipped ${skipped.length} that overlapped.` : ''}`);
    if (view() !== 'calendar') location.hash = 'calendar'; else render();
  });

  /* ---------- Time off ---------- */
  $('#offBtn').addEventListener('click', () => {
    $('#oFrom').value = sel || keyOf(today()); $('#oTo').value = sel || keyOf(today());
    $('#oWho').innerHTML = options([['', 'Everyone'], ...C.teachers.map((t) => [t.id, t.name])], '');
    $('#offResult').innerHTML = ''; $('#offErr').textContent = '';
    open('#off');
  });
  $('#oSave').addEventListener('click', () => {
    const from = $('#oFrom').value, to = $('#oTo').value;
    if (!from || !to || to < from) { $('#offErr').textContent = 'Pick a start date and an end date on or after it.'; return; }
    const r = D.timeOff(from, to, $('#oWho').value);
    $('#offErr').textContent = '';
    $('#offResult').innerHTML = `<p><b>Removed ${r.removed} open ${r.removed === 1 ? 'time' : 'times'}.</b></p>`
      + (r.kept.length ? `<p>These are booked or requested. Move or cancel each one:</p><ul class="olist">${r.kept.sort((x, y) => startOf(x) - startOf(y)).map((s) => slotButton(s)).join('')}</ul>` : '');
    render();
  });

  /* ---------- Families ---------- */
  $('#famBtn').addEventListener('click', () => {
    ['#mName', '#mEmail', '#mPhone', '#mDancer', '#mAge', '#mStudio'].forEach((id) => { $(id).value = ''; });
    $('#fmErr').textContent = '';
    open('#fam');
  });
  $('#mSave').addEventListener('click', () => {
    const v = (id) => $(id).value.trim(), fail = (m) => { $('#fmErr').textContent = m; };
    const email = v('#mEmail').toLowerCase(), age = Number(v('#mAge'));
    if (!v('#mName')) return fail('Add the parent or guardian name.');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Check the email address.');
    if (D.db.accounts.some((a) => a.email === email)) return fail('A family with that email already exists.');
    if (!v('#mDancer') || !age) return fail("Add the dancer's name and age.");
    const a = D.upsertAccount({ name: v('#mName'), email, phone: v('#mPhone'), sms: false, created: new Date().toISOString(), addedByOwner: true });
    D.addDancer(a, { name: v('#mDancer'), age, studio: v('#mStudio') });
    D.send('email', a.email, a.name, `Set up your account with ${C.teacher.name}`,
      `Hi ${firstName(a.name)}, ${C.teacher.firstName} added you as a student. Set a password and sign the lesson waiver here before your first lesson.`);
    D.save();
    closeAll(); openFams.add(a.id); toast('Family added, and they were emailed a link to finish setting up.'); render();
  });
  function sendWaiver(aid) {
    const a = D.account(aid);
    D.send('email', a.email, a.name, 'Please sign the lesson waiver', `Hi ${firstName(a.name)}, please sign the liability waiver and medical release for your dancer before the next lesson. It takes a minute.`);
    D.save(); toast(`Waiver link emailed to ${a.name}.`);
  }

  /* ---------- Wiring ---------- */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-edit],[data-approve],[data-decline],[data-ocancel],[data-day],[data-copy],[data-waiver],[data-kind],[data-quick],[data-close],#bkBook');
    if (!el) return;
    const ds = el.dataset;
    if (ds.edit) { closeAll(); openEdit(ds.edit); }
    else if (ds.approve) {
      const b = D.db.bookings.find((x) => x.id === ds.approve), { d } = fam(b);
      D.decide(ds.approve, true); closeAll();
      toast(`Approved ${d ? firstName(d.name) : 'the lesson'}. The family has been told.`); render();
    }
    else if (ds.decline) { closeAll(); openDecline(ds.decline); }
    else if (ds.ocancel) ownerCancel(el);
    else if (ds.day) { sel = ds.day; renderCal(); }
    else if (ds.copy) copyWeek(ds.copy);
    else if (ds.waiver) sendWaiver(ds.waiver);
    else if (ds.kind) setKind(ds.kind);
    else if (ds.quick) $('#dcNote').value = ds.quick;
    else if ('close' in ds) el.closest('dialog').close();
    else if (el.id === 'bkBook') bookStudent();
  });
  document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
  window.addEventListener('hashchange', render);
  D.onChange(render); // a family requested or cancelled in another tab

  render();
}
