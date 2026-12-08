/*
  Owner dashboard
  ---------------
  Only the owner uses this page. Guest teachers never sign in: the owner assigns
  them to times, and they're sent their lessons automatically.
  Views (by #hash): today, calendar, students, teachers, money, messages.
*/
{
  const D = window.DP;
  const { C, esc, money, fill, fmtTime, fmtDate, fmtRange, fmtStamp, clock, startOf, keyOf, fromKey, addDays, today, mondayOf, toMin, toHHMM, firstName, shortName, ago } = D;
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
  const teacherOpts = (cur) => options(D.teachers().filter((t) => t.active !== false || t.id === cur).map((t) => [t.id, t.owner ? `${t.name} (you)` : t.name]), cur);
  const lessonOpts = (cur, minutes, k) => options(D.lessons().map((l) => [l.id, `${l.name}, ${money(D.price(l.id, minutes, k))}`]), cur);
  const md = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  // Copy text, or show it to select by hand when the clipboard is blocked.
  async function copyText(text, box, done) {
    try { await navigator.clipboard.writeText(text); toast(done); }
    catch (e) { box.hidden = false; box.value = text; box.select(); toast('Select the text below and copy it.'); }
  }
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
  const VIEWS = ['today', 'calendar', 'students', 'teachers', 'money', 'messages'];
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
    const aw = D.away();
    $('#oAway').hidden = !aw;
    if (aw) $('#oAway').textContent = aw.now ? `Away until ${md(addDays(aw.back, -1))}` : `Away from ${md(aw.from)}`;
    ({ today: renderToday, calendar: renderCal, students: renderStudents, teachers: renderTeachers, money: renderMoney, messages: renderMessages })[v]();
  }

  // When a request expires, in words.
  function expiryText(b) {
    const dl = D.deadline(b), left = dl.at - Date.now();
    const when = left < D.HOUR ? 'in under an hour' : left < 24 * D.HOUR ? `in ${Math.round(left / D.HOUR)} h` : fmtStamp(dl.at);
    return { soon: left < (B.expiryWarningHours || 6) * D.HOUR, text: `${dl.held ? "Held while you're away. " : ''}Expires ${when}${dl.capped ? ', shortly before the lesson' : ''}` };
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
      [money(Math.round(booked.reduce((sum, b) => sum + D.lessonPrice(b), 0))), 'Booked this week'],
      [openLeft, 'Open times left this week'],
      [guest, 'Taught by guest teachers'],
    ];
    $('#stats').innerHTML = figs.map(([n, l]) => `<div><dt>${esc(l)}</dt><dd>${esc(n)}</dd></div>`).join('');

    $('#reqList').innerHTML = reqs.length ? reqs.map((b) => {
      const s = D.slot(b.slotId), { a: acc, d } = fam(b), t = D.teacher(s.teacher), ex = expiryText(b);
      return `<article class="rq">
        <div class="rq-when"><b>${esc(fmtDate(startOf(s)))}</b><span>${fmtTime(s.start)}, ${s.minutes} min</span></div>
        <div class="rq-body">
          <b class="rq-name">${esc(dancerLabel(d))}</b>${d && d.studio ? ` <span class="muted">${esc(d.studio)}</span>` : ''}
          <p>${esc(D.lesson(b.lesson).name)}, ${money(D.lessonPrice(b))}, with <i class="dot" style="--c:${esc(t.color)}"></i> ${esc(t.short)} in ${esc(D.room(s.room).name)}</p>
          ${b.notes ? `<p class="quote">${esc(b.notes)}</p>` : ''}
          <small>From ${esc(acc.name)}, ${esc(ago(b.created))}. ${esc(acc.phone)}${acc.waiver ? '' : '. Waiver not signed yet'}</small>
          <small class="exp${ex.soon ? ' soon' : ''}">${esc(ex.text)}</small>
        </div>
        <div class="rq-act">
          <button type="button" class="btn red sm" data-approve="${esc(b.id)}">Approve</button>
          <button type="button" class="btn ghost sm" data-decline="${esc(b.id)}">Decline</button>
          <button type="button" class="link" data-edit="${esc(s.id)}">Change time or teacher</button>
        </div></article>`;
    }).join('') : '<p class="empty">No requests waiting. New ones show up here, and you get a text.</p>';

    const hrs = Number(D.db.settings.expiryHours), aw = D.away();
    $('#reqRule').textContent = `${hrs ? `Unanswered requests expire after ${hrs} hours` : `Unanswered requests expire ${B.requestCutoffHours} hours before the lesson`}; the family is told and the time opens up again.`
      + (aw ? ` You're away ${aw.now ? 'now' : `from ${fmtDate(aw.from)}`}, back on ${fmtDate(aw.back)}: requests wait until you're back.` : '');
    const since = Date.now() - 7 * D.DAY;
    const gone = D.db.bookings.filter((b) => b.status === 'expired' && D.slot(b.slotId) && new Date(b.decidedAt) > since).sort((x, y) => new Date(y.decidedAt) - new Date(x.decidedAt));
    $('#expired').innerHTML = gone.length ? `<details class="gone"><summary>${gone.length} ${gone.length === 1 ? 'request' : 'requests'} expired in the last week</summary><ul>${gone.map((b) => {
      const s = D.slot(b.slotId), { a: acc, d } = fam(b);
      return `<li><span>${esc(fmtDate(startOf(s)))}, ${fmtTime(s.start)}</span><span>${esc(d ? d.name : '')} <span class="muted">(${esc(acc.name)}, ${esc(acc.phone)})</span></span></li>`;
    }).join('')}</ul></details>` : '';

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
    return `<li><span>${esc(fmtDate(startOf(s)))}, ${fmtTime(s.start)}</span><span>${esc(d ? firstName(d.name) : '')}, ${esc(D.lesson(b.lesson).name)} with ${esc(t.short)}, ${money(D.lessonPrice(b))}</span><span class="muted">${st}</span></li>`;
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
          <span class="fam-tags">${a.waiver ? '' : '<span class="tag minereq">Waiver needed</span>'}${a.discount ? `<span class="tag held">${esc(a.discount.pct)}% off</span>` : ''}${a.sms ? '<span class="tag booked">Texts on</span>' : ''}</span>
        </summary>
        <div class="fam-body">
          <p>${esc(a.email)}, ${esc(a.phone)}. ${a.agreedAt ? `Agreed to terms ${esc(fmtDate(new Date(a.agreedAt)))}.` : 'Has not agreed to terms yet.'}
            ${a.waiver ? `Waiver signed by ${esc(a.waiver.name)}, ${esc(fmtDate(new Date(a.waiver.at)))}.` : `Waiver not signed. <button type="button" class="link" data-waiver="${esc(a.id)}">Email the waiver link</button>`}</p>
          ${a.dancers.map((d) => `<div class="field"><label for="n-${esc(d.id)}">Private notes on ${esc(d.name)}${d.studio ? ` (${esc(d.studio)})` : ''}</label>
            <textarea id="n-${esc(d.id)}" rows="2" data-note="${esc(a.id)}|${esc(d.id)}" placeholder="Only you see these">${esc(d.ownerNotes || '')}</textarea></div>`).join('')}
          <div class="disc-edit">
            <div class="field pct"><label for="dp-${esc(a.id)}">Discount</label><span><input id="dp-${esc(a.id)}" type="number" min="0" max="100" step="1" value="${esc(a.discount ? a.discount.pct : '')}" placeholder="0"> %</span></div>
            <div class="field grow"><label for="dr-${esc(a.id)}">Reason</label><input id="dr-${esc(a.id)}" value="${esc(a.discount ? a.discount.reason : '')}" placeholder="Weekly lessons through May"></div>
            <button type="button" class="btn ghost sm" data-disc="${esc(a.id)}">Save discount</button>
            <label class="check span-all"><input type="checkbox" id="du-${esc(a.id)}" checked>Also apply to their upcoming lessons</label>
          </div>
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
  // What a guest teacher is sent automatically, in words.
  function sendsText(t) {
    const n = t.notify || {}, by = { text: 'by text', email: 'by email', both: 'by text and email' }[n.by] || 'by text';
    const what = [n.nightly && `Tomorrow's lessons at ${fmtTime(toMin(C.messages.teacherScheduleAt || '19:00'))}`, n.changes && (n.nightly ? 'changes' : 'Changes') + ' as they happen'].filter(Boolean);
    return what.length ? `${what.join(' and ')}, ${by}` : 'Nothing. Copy their week to send it.';
  }
  function renderTeachers() {
    const [a, z] = weekBounds(0);
    $('#teachers').innerHTML = D.teachers().map((t) => {
      const slots = D.db.slots.filter((s) => s.teacher === t.id && s.date >= a && s.date <= z).sort((x, y) => startOf(x) - startOf(y));
      const lessons = slots.filter((s) => s.kind === 'lesson');
      const booked = lessons.filter((s) => { const b = D.activeBooking(s.id); return b && b.status === 'approved'; });
      const mins = booked.reduce((m, s) => m + s.minutes, 0);
      const rows = slots.filter((s) => s.kind === 'class' || D.activeBooking(s.id));
      const off = t.active === false;
      return `<article class="tcard${off ? ' off' : ''}">
        <div class="t-head"><span class="mono" style="--c:${esc(t.color)}">${esc(initials(t.name))}</span><div><b>${esc(t.name)}</b><small>${esc(t.owner ? 'You' : t.role)}. ${esc((t.styles || []).join(', '))}</small></div>${off ? '<span class="tag booked">Not shown</span>' : ''}</div>
        ${t.owner ? '' : `${t.bio ? `<p class="t-bio">${esc(t.bio)}</p>` : '<p class="t-bio muted">No background yet. Add a few lines and it shows on your site.</p>'}
        <dl class="t-meta">
          <div><dt>Contact</dt><dd>${esc(t.phone || 'No phone')}<br>${esc(t.email || 'No email')}</dd></div>
          <div><dt>Sent automatically</dt><dd>${esc(sendsText(t))}</dd></div>
          <div><dt>Pay</dt><dd>${esc(D.payText(t))}</dd></div>
        </dl>`}
        <h4 class="t-wk">This week</h4>
        <dl class="t-stats"><div><dt>Booked</dt><dd>${booked.length}</dd></div><div><dt>Hours</dt><dd>${(mins / 60).toFixed(mins % 60 ? 1 : 0)}</dd></div><div><dt>Still open</dt><dd>${lessons.filter((s) => D.stateOf(s).s === 'open').length}</dd></div></dl>
        <ul class="t-week">${rows.length ? rows.map((s) => {
          const b = D.activeBooking(s.id), { d } = b ? fam(b) : {};
          return `<li><span>${esc(fmtDate(startOf(s)))}, ${fmtTime(s.start)}</span><span>${esc(s.kind === 'class' ? s.label : d ? d.name : '')}${b && b.status === 'requested' ? ' <span class="muted">(request)</span>' : ''}</span></li>`;
        }).join('') : '<li class="muted">Nothing booked this week.</li>'}</ul>
        <div class="t-act">
          ${t.owner ? '' : `<button type="button" class="btn ghost sm" data-tedit="${esc(t.id)}">Edit</button>`}
          <button type="button" class="btn ghost sm" data-copy="${esc(t.id)}">Copy ${esc(t.short)}'s week</button>
        </div>
        <textarea class="copybox" id="cp-${esc(t.id)}" rows="6" readonly hidden aria-label="${esc(t.short)}'s week"></textarea>
      </article>`;
    }).join('');
  }
  const copyWeek = (tid) => { const t = D.teacher(tid); copyText(weekText(t), $(`#cp-${tid}`), `Copied ${t.short}'s week. Paste it into a text or email.`); };

  /* Rates and pay: what guest teachers earn, lesson rates, family discounts */
  const PERIODS = [['w0', 'This week'], ['w-1', 'Last week'], ['m0', 'This month'], ['m-1', 'Last month']];
  let per = 'w0';
  const openPay = new Set();
  function period(p) {
    const n = Number(p.slice(1));
    if (p[0] === 'w') { const [a, z, mon] = weekBounds(n); return { a, z, label: `${md(mon)} – ${md(addDays(mon, 6))}` }; }
    const t = today(), first = new Date(t.getFullYear(), t.getMonth() + n, 1), last = new Date(t.getFullYear(), t.getMonth() + n + 1, 0);
    return { a: keyOf(first), z: keyOf(last), label: first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
  }
  const hoursOf = (items) => { const m = items.reduce((x, i) => x + i.s.minutes, 0); return (m / 60).toFixed(m % 60 ? 1 : 0); };
  function payStatement(r, label) {
    const lines = r.taught.map((i) => {
      const { d } = fam(i.b);
      return `${fmtDate(startOf(i.s))}, ${fmtTime(i.s.start)}: ${d ? shortName(d.name) : 'Dancer'}, ${D.lesson(i.b.lesson).name.toLowerCase()}, ${i.s.minutes} min, ${money(i.pay)}${i.paid ? ' (paid)' : ''}`;
    });
    return `${r.t.name}: pay for ${label}\n${D.payText(r.t)}\n\n${lines.join('\n') || 'No lessons taught.'}\n\nTotal ${money(r.pay)}${r.pay !== r.owed ? `, of which ${money(r.pay - r.owed)} is paid` : ''}. Owed ${money(r.owed)}.\n${C.studio.name}`;
  }
  function renderMoney() {
    $('#payPer').innerHTML = PERIODS.map(([v, l]) => `<button type="button" data-per="${v}" aria-pressed="${v === per}">${l}</button>`).join('');
    const { a, z, label } = period(per);
    const rep = D.payReport(a, z).filter((r) => r.t.owner || r.t.active !== false || r.taught.length || r.upcoming.length);
    const sum = (k) => D.round2(rep.reduce((x, r) => x + r[k], 0));
    const taught = rep.reduce((x, r) => x + r.taught.length, 0), up = rep.flatMap((r) => r.upcoming);
    const status = (r) => {
      if (r.t.owner) return '<span class="muted">Yours</span>';
      if (r.owed > 0) return `<b class="owed">Owed ${money(r.owed)}</b><button type="button" class="btn red sm" data-paid="${esc(r.t.id)}">Mark paid</button>`;
      if (r.taught.length) { const last = r.taught.map((i) => i.paid).filter(Boolean).sort((x, y) => new Date(y.at) - new Date(x.at))[0]; return `<span class="tag mine">Paid</span><small>${esc(md(new Date(last.at)))}</small>`; }
      return '<span class="muted">Nothing taught yet</span>';
    };
    $('#pay').innerHTML = `<p class="small o-note">${esc(label)}. Lessons count once they've been taught. Pay follows each teacher's setting; change it with Edit on the Teachers tab.</p>
      <table class="pay-t">
        <thead><tr><th scope="col">Teacher</th><th scope="col" class="n">Lessons</th><th scope="col" class="n">Lesson fees</th><th scope="col" class="n">Teacher pay</th><th scope="col" class="n">Studio keeps</th><th scope="col">Status</th></tr></thead>
        <tbody>${rep.map((r) => `<tr>
          <th scope="row"><span class="t-name"><i class="dot" style="--c:${esc(r.t.color)}"></i>${esc(r.t.name)}</span><small>${esc(D.payText(r.t))}</small></th>
          <td class="n" data-l="Lessons">${r.taught.length}<small>${hoursOf(r.taught)} h</small></td>
          <td class="n" data-l="Lesson fees">${money(r.fees)}</td>
          <td class="n" data-l="Teacher pay">${r.t.owner ? '–' : money(r.pay)}</td>
          <td class="n" data-l="Studio keeps">${money(r.fees - r.pay)}</td>
          <td class="st"><div>${status(r)}${r.taught.length && !r.t.owner ? `<button type="button" class="link" data-paydet="${esc(r.t.id)}" aria-expanded="${openPay.has(r.t.id)}">${openPay.has(r.t.id) ? 'Hide lessons' : 'Lessons'}</button>` : ''}</div></td>
        </tr>${r.t.owner || !r.taught.length ? '' : `<tr class="pay-det"${openPay.has(r.t.id) ? '' : ' hidden'}><td colspan="6">
          <ul class="pay-items">${r.taught.map((i) => { const { d } = fam(i.b); return `<li><span>${esc(fmtDate(startOf(i.s)))}, ${fmtTime(i.s.start)}</span><span>${esc(d ? shortName(d.name) : '')}, ${esc(D.lesson(i.b.lesson).name)}, ${i.s.minutes} min</span><span class="n">${money(i.fee)}</span><span class="n"><b>${money(i.pay)}</b></span><span class="muted">${i.paid ? `Paid ${esc(md(new Date(i.paid.at)))}` : 'Owed'}</span></li>`; }).join('')}</ul>
          <button type="button" class="btn ghost sm" data-paycopy="${esc(r.t.id)}">Copy statement for ${esc(r.t.short)}</button>
          <textarea class="copybox" id="pc-${esc(r.t.id)}" rows="6" readonly hidden aria-label="${esc(r.t.short)}'s pay statement"></textarea>
        </td></tr>`}`).join('')}</tbody>
        <tfoot><tr><th scope="row">Total</th><td class="n" data-l="Lessons">${taught}</td><td class="n" data-l="Lesson fees">${money(sum('fees'))}</td><td class="n" data-l="Teacher pay">${money(sum('pay'))}</td><td class="n" data-l="Studio keeps">${money(sum('fees') - sum('pay'))}</td><td class="st">${sum('owed') > 0 ? `<b class="owed">Owed ${money(sum('owed'))}</b>` : ''}</td></tr></tfoot>
      </table>
      ${up.length ? `<p class="small o-note">Still to teach in this period: ${up.length} booked ${up.length === 1 ? 'lesson' : 'lessons'}, ${money(sum('upcomingFees'))} in lesson fees, about ${money(sum('upcomingPay'))} in teacher pay.</p>` : ''}`;

    const k = keyOf(today());
    $('#rates').innerHTML = D.lessons().map((l) => {
      const n = D.nextRate(l);
      return `<li><div><b>${esc(l.name)}</b><small>${n ? `${money(n.per45)} from ${esc(fmtDate(fromKey(n.from)))}` : `30 min ${money(D.price(l.id, 30, k))}, 60 min ${money(D.price(l.id, 60, k))}`}</small></div>
        <span class="amt">${money(D.rateNow(l))}</span><button type="button" class="btn ghost sm" data-rate="${esc(l.id)}">Change</button></li>`;
    }).join('');
    const disc = D.db.accounts.filter((x) => D.discountOf(x)).sort((x, y) => x.name.localeCompare(y.name));
    $('#discounts').innerHTML = disc.length ? disc.map((x) => `<li><div><b>${esc(x.name)}</b><small>${esc(x.discount.reason || 'No reason given')}</small></div>
      <span class="amt">${esc(x.discount.pct)}% off</span><button type="button" class="btn ghost sm" data-gofam="${esc(x.id)}">Edit</button></li>`).join('')
      : '<li class="muted">No family discounts yet.</li>';
  }
  function markPaid(btn) {
    const tid = btn.dataset.paid, { a, z } = period(per), r = D.payReport(a, z).find((x) => x.t.id === tid);
    if (!btn.dataset.armed) { btn.dataset.armed = '1'; btn.textContent = `Confirm ${money(r.owed)} paid`; btn.classList.add('danger'); return; }
    const p = D.markPaid(tid, a, z);
    if (p) toast(`Marked ${money(p.amount)} paid to ${D.teacher(tid).short}.`);
    renderMoney();
  }

  /* Rates */
  let rateId = null;
  function openRate(lid) {
    const l = D.lesson(lid), n = D.nextRate(l);
    rateId = lid;
    $('#rtTitle').textContent = `${l.name}: change the rate`;
    $('#rtWhat').textContent = `Now ${money(D.rateNow(l))} for 45 minutes.`;
    $('#rtPrice').value = n ? n.per45 : D.rateNow(l);
    $('#rtFrom').value = n ? n.from : keyOf(today());
    $('#rtFrom').min = keyOf(today());
    $('#rtNext').innerHTML = n ? `<p class="small">Already set: ${money(n.per45)} from ${esc(fmtDate(fromKey(n.from), true))}. <button type="button" class="link" data-dropnext="${esc(lid)}">Remove that change</button></p>` : '';
    $('#rtErr').textContent = '';
    rateExample();
    open('#rate');
  }
  function rateExample() {
    const v = Number($('#rtPrice').value), r = (m) => money(Math.round((v * m) / 45 / 5) * 5);
    $('#rtEx').textContent = v > 0 ? `Other lengths: 30 min ${r(30)}, 60 min ${r(60)}, 90 min ${r(90)}.` : '';
  }
  $('#rtPrice').addEventListener('input', rateExample);
  $('#rtSave').addEventListener('click', () => {
    const v = Number($('#rtPrice').value), from = $('#rtFrom').value || keyOf(today()), l = D.lesson(rateId);
    if (!(v > 0)) { $('#rtErr').textContent = 'Enter the new price for 45 minutes.'; return; }
    D.setRate(rateId, v, from);
    closeAll();
    toast(from > keyOf(today()) ? `${l.name} goes to ${money(v)} on ${fmtDate(fromKey(from))}.` : `${l.name} is now ${money(v)}. Your site shows the new price.`);
    render();
  });

  /* Messages: reminders coming up, and everything sent */
  function renderMessages() {
    const rem = D.reminders().slice(0, 30).map((r) => ({ at: r.at, name: r.a.name, kind: 'Reminder', channels: r.channels, text: fill(r.a.sms ? C.messages.reminder.sms : C.messages.reminder.body, D.vars(r.b)) }));
    const sch = D.teacherSchedules(7).map((x) => ({ at: x.at, name: x.t.name, kind: 'Teacher schedule', channels: x.channels, text: x.text }));
    const list = [...rem, ...sch].sort((x, y) => x.at - y.at).slice(0, 24);
    $('#remList').innerHTML = list.length ? list.map((r) => `<li><div class="m-meta"><span class="tag ${r.kind === 'Reminder' ? 'booked' : 'held'}">${r.kind}</span><b>${esc(r.name)}</b><span>${esc(fmtStamp(r.at))}, by ${r.channels.join(' and ')}</span></div>
      <p>${esc(r.text)}</p></li>`).join('') : '<li class="empty">Nothing coming up.</li>';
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
        <p>Price ${money(D.lessonPrice(b))}${b.discountPct ? `, after a ${esc(b.discountPct)}% family discount` : ''}.${b.auto ? ' Confirmed automatically while you were away.' : ''}</p>
        ${b.notes ? `<p class="quote">${esc(b.notes)}</p>` : ''}
        ${d && d.ownerNotes ? `<p class="small">Your notes: ${esc(d.ownerNotes)}</p>` : ''}
      </div>
      <div class="field"><label for="eLesson">Lesson</label><select id="eLesson">${lessonOpts(b.lesson, s.minutes, s.date)}</select></div>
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
      <div class="field"><label for="bkLesson">Lesson</label><select id="bkLesson">${lessonOpts(D.lessons()[0].id, s.minutes, s.date)}</select></div></div>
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
    const changes = { date: $('#eDate').value, start: toMin($('#eStart').value), minutes: Number($('#eLen').value), room: $('#eRoom').value, teacher: $('#eTeacher').value }, before = { ...s };
    if (s.kind === 'class') changes.label = $('#eLabel').value.trim() || s.label;
    const r = D.updateSlot(editing, changes, $('#eNotify').checked);
    if (r.error) { $('#edErr').textContent = r.error; return; }
    const b = D.activeBooking(editing), ls = $('#eLesson');
    if (b && ls && ls.value !== b.lesson) D.setLesson(b.id, ls.value);
    closeAll();
    sel = changes.date; wk = weekOf(changes.date);
    // Who heard about it: the family if asked, and the guest teacher if they get changes.
    const t = D.teacher(changes.teacher), moved = ['date', 'start', 'minutes', 'room', 'teacher'].some((k) => changes[k] !== before[k]), ok = moved && b && b.status === 'approved';
    const told = [ok && $('#eNotify').checked && 'The family', ok && !t.owner && t.notify && t.notify.changes && t.short].filter(Boolean);
    toast(told.length ? `Saved. ${told.join(' and ')} ${told.length > 1 ? 'have' : 'has'} been told.` : 'Saved.');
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
    $('#oWho').innerHTML = options([['', 'Everyone'], ...D.teachers().map((t) => [t.id, t.name])], '');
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
  function saveDiscount(aid) {
    const raw = $(`#dp-${aid}`).value, pct = Number(raw) || 0, a = D.account(aid);
    if (pct < 0 || pct > 100) { toast('A discount is between 0 and 100%.'); return; }
    const n = D.setDiscount(aid, pct, $(`#dr-${aid}`).value.trim(), $(`#du-${aid}`).checked);
    const up = n ? ` ${n} upcoming ${n === 1 ? 'lesson was' : 'lessons were'} updated.` : '';
    toast(pct ? `${a.name}: ${pct}% off from now on.${up}` : `Discount removed for ${a.name}.${up}`);
    render();
  }
  function sendWaiver(aid) {
    const a = D.account(aid);
    D.send('email', a.email, a.name, 'Please sign the lesson waiver', `Hi ${firstName(a.name)}, please sign the liability waiver and medical release for your dancer before the next lesson. It takes a minute.`);
    D.save(); toast(`Waiver link emailed to ${a.name}.`);
  }

  /* ---------- Guest teachers: add and edit ---------- */
  const PALETTE = ['#0f7c86', '#7a5af0', '#d9822b', '#2f7d32', '#b5357c', '#3a6fd8', '#8a6d1f'];
  let tEditing = null;
  function openTeacher(tid) {
    const t = tid ? D.teacher(tid) : null, n = (t && t.notify) || { nightly: true, changes: true, by: 'text' }, pay = (t && t.pay) || { model: 'perLesson', rate: '' };
    tEditing = t ? t.id : null;
    $('#tcTitle').textContent = t ? `Edit ${t.name}` : 'Add a guest teacher';
    $('#tName').value = t ? t.name : '';
    $('#tShort').value = t ? t.short : '';
    $('#tRole').value = t ? t.role : 'Guest teacher';
    $('#tStyles').value = t ? (t.styles || []).join(', ') : '';
    $('#tBio').value = t ? t.bio || '' : '';
    $('#tPhone').value = t ? t.phone || '' : '';
    $('#tEmail').value = t ? t.email || '' : '';
    $('#tNightly').checked = !!n.nightly;
    $('#tChanges').checked = !!n.changes;
    $('#tBy').value = n.by || 'text';
    $('#tNightlyLbl').textContent = `Their lessons for the next day, the evening before at ${fmtTime(toMin(C.messages.teacherScheduleAt || '19:00'))}`;
    $('#tPay').innerHTML = options(Object.entries(D.PAY).map(([k, v]) => [k, v.label]), pay.model);
    $('#tRate').value = pay.rate;
    $('#tColor').value = t ? t.color : PALETTE.find((c) => !D.teachers().some((x) => x.color === c)) || PALETTE[0];
    $('#tActive').checked = t ? t.active !== false : true;
    $('#tcErr').textContent = '';
    payExample();
    open('#tch');
  }
  // A worked example of the pay setting, on a 45-minute lesson of the first type.
  function payExample() {
    const m = $('#tPay').value, r = Number($('#tRate').value) || 0, l = D.lessons()[0], fee = D.price(l.id, 45);
    const who = $('#tShort').value.trim() || firstName($('#tName').value) || 'They';
    $('#tRateWrap').hidden = m === 'none';
    $('#tRateLbl').textContent = { perLesson: 'Amount per lesson ($)', perHour: 'Hourly rate ($)', percent: 'Their share (%)', roomFee: 'Room fee per hour ($)' }[m] || 'Rate';
    const pay = { perLesson: r, perHour: r * 0.75, percent: (fee * r) / 100, roomFee: fee - r * 0.75 }[m] || 0;
    $('#tPayEx').textContent = m === 'none' ? "No pay is tracked for them here." : `Example: a 45 minute ${l.name.toLowerCase()} lesson at ${money(fee)}. ${who} gets ${money(pay)} and the studio keeps ${money(fee - pay)}.`;
  }
  ['#tPay', '#tRate', '#tShort', '#tName'].forEach((x) => $(x).addEventListener('input', payExample));
  $('#tAddBtn').addEventListener('click', () => openTeacher(null));
  $('#tcSave').addEventListener('click', () => {
    const v = (x) => $(x).value.trim(), fail = (m) => { $('#tcErr').textContent = m; };
    const name = v('#tName'), phone = v('#tPhone'), email = v('#tEmail').toLowerCase(), model = $('#tPay').value, rate = Number($('#tRate').value);
    const notify = { nightly: $('#tNightly').checked, changes: $('#tChanges').checked, by: $('#tBy').value }, sends = notify.nightly || notify.changes;
    if (!name) return fail('Add their name.');
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Check the email address.');
    if (sends && notify.by !== 'email' && phone.replace(/\D/g, '').length < 10) return fail('Add a mobile number to send texts, or send by email.');
    if (sends && notify.by !== 'text' && !email) return fail('Add an email address, or send by text.');
    if (model !== 'none' && ($('#tRate').value === '' || !(rate >= 0))) return fail('Add the pay rate.');
    if (model === 'percent' && rate > 100) return fail('A share can be at most 100%.');
    const t = D.saveTeacher({ id: tEditing, name, short: v('#tShort') || firstName(name), role: v('#tRole') || 'Guest teacher', styles: v('#tStyles').split(',').map((x) => x.trim()).filter(Boolean),
      bio: v('#tBio'), phone, email, color: $('#tColor').value, active: $('#tActive').checked, notify, pay: { model, rate: model === 'none' ? 0 : rate } });
    closeAll();
    toast(tEditing ? `Saved ${t.short}. Your site shows the change.` : `Added ${t.short}. Assign them to times under Schedule.`);
    render();
  });

  /* ---------- Request expiry and time away ---------- */
  function openPrefs() {
    const st = D.db.settings, aw = D.away(), hrs = Number(st.expiryHours);
    $('#pfExp').innerHTML = options([...new Set([24, 48, 72, hrs])].filter((h) => h > 0).sort((x, y) => x - y).map((h) => [h, `${h} hours`]).concat([[0, `Only when the lesson is ${B.requestCutoffHours} hours away`]]), hrs);
    $('#pfExpHelp').textContent = `When a request expires, the family is told and the time opens up again. You get a text ${B.expiryWarningHours} hours before. Requests never wait past ${B.requestCutoffHours} hours before the lesson. A change applies to requests waiting now too.`;
    $('#pfAway').checked = !!aw;
    $('#pfAwayBox').hidden = !aw;
    $('#pfFrom').value = aw ? st.away.from : keyOf(today());
    $('#pfBack').value = aw ? st.away.back : keyOf(addDays(today(), 7));
    $('#pfNote').value = aw ? st.away.note || '' : '';
    $('#pfAuto').checked = !!st.autoApproveGuests;
    $('#pfErr').textContent = '';
    open('#prefs');
  }
  $('#prefBtn').addEventListener('click', openPrefs);
  $('#oAway').addEventListener('click', openPrefs);
  $('#pfAway').addEventListener('change', () => { $('#pfAwayBox').hidden = !$('#pfAway').checked; });
  $('#pfSave').addEventListener('click', () => {
    const fail = (m) => { $('#pfErr').textContent = m; };
    const next = { expiryHours: Number($('#pfExp').value), autoApproveGuests: $('#pfAuto').checked, away: null };
    if ($('#pfAway').checked) {
      const from = $('#pfFrom').value, back = $('#pfBack').value;
      if (!from || !back || back <= from) return fail("Pick your first day away and a later day you're back.");
      if (back <= keyOf(today())) return fail("The day you're back has already passed.");
      next.away = { from, back, note: $('#pfNote').value.trim() };
    }
    D.saveSettings(next);
    D.sweep();
    closeAll();
    toast(next.away ? `Saved. Your site shows you're away from ${md(fromKey(next.away.from))}.` : 'Saved.');
    render();
  });

  /* ---------- Wiring ---------- */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-edit],[data-approve],[data-decline],[data-ocancel],[data-day],[data-copy],[data-waiver],[data-kind],[data-quick],[data-close],[data-tedit],[data-disc],[data-per],[data-paid],[data-paydet],[data-paycopy],[data-rate],[data-dropnext],[data-gofam],#bkBook');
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
    else if (ds.tedit) openTeacher(ds.tedit);
    else if (ds.disc) saveDiscount(ds.disc);
    else if (ds.per) { per = ds.per; renderMoney(); }
    else if (ds.paid) markPaid(el);
    else if (ds.paydet) { if (openPay.has(ds.paydet)) openPay.delete(ds.paydet); else openPay.add(ds.paydet); renderMoney(); }
    else if (ds.paycopy) { const { a, z, label } = period(per), r = D.payReport(a, z).find((x) => x.t.id === ds.paycopy); copyText(payStatement(r, label), $(`#pc-${ds.paycopy}`), `Copied ${r.t.short}'s pay statement.`); }
    else if (ds.rate) openRate(ds.rate);
    else if (ds.dropnext) { D.dropNextRate(ds.dropnext); closeAll(); toast('Scheduled price change removed.'); render(); }
    else if (ds.gofam) { openFams.add(ds.gofam); location.hash = 'students'; setTimeout(() => { const f = document.querySelector(`[data-fam="${ds.gofam}"]`); if (f) f.scrollIntoView({ block: 'start' }); }, 0); }
    else if ('close' in ds) el.closest('dialog').close();
    else if (el.id === 'bkBook') bookStudent();
  });
  document.querySelectorAll('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));
  window.addEventListener('hashchange', render);
  D.onChange(render); // a family requested or cancelled in another tab
  setInterval(() => { if (D.sweep()) render(); }, 60e3); // expire requests that ran out of time

  render();
}
