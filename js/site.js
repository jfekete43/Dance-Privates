/*
  Public site
  -----------
  Renders the owner's page from js/config.js and runs the request flow:
  a family picks an open time, makes an account (or signs in), picks a dancer,
  agrees to the terms and waiver once, and sends a request for the owner to approve.
*/
{
  const D = window.DP;
  const { C, esc, money, fill, fmtTime, fmtDate, fmtStamp, relDay, clock, startOf, keyOf, fromKey, addDays, today, mondayOf, firstName } = D;
  const T = C.teacher, S = C.studio, B = C.booking, R = C.rooms;
  const $ = (s) => document.querySelector(s);
  D.applyTheme();
  D.load();
  const me = () => (D.db.session ? D.account(D.db.session) : null);

  /* ---------- Static content ---------- */
  function renderStatic() {
    document.title = C.site.title || document.title;
    $('#notice').textContent = C.site.sampleNotice || '';
    $('#brand').textContent = T.name;
    $('#hName').textContent = T.name;
    $('#hLede').textContent = T.lede;

    const p = $('#portrait');
    if (T.photo) { p.classList.add('photo'); p.innerHTML = `<img src="${esc(T.photo)}" alt="${esc(T.name)}">`; }
    else { p.innerHTML = `<span aria-hidden="true">${esc(T.initials)}</span>`; p.setAttribute('role', 'img'); p.setAttribute('aria-label', `${T.name} monogram`); }
    $('#aboutTitle').textContent = `About ${T.firstName}`;
    $('#bio').innerHTML = T.bio.map((x) => `<p>${esc(fill(x, D.base))}</p>`).join('');
    $('#facts').innerHTML = T.facts.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');
    $('#styles').innerHTML = T.styles.map((s) => `<li>${esc(s)}</li>`).join('');
    $('#guestsNote').textContent = `All lessons are booked through ${T.firstName}. Each time in the schedule shows who teaches it.`;
    $('#lessonsIntro').textContent = `Every lesson is private: one dancer, or a duo or trio, with the room to yourselves. Most lessons are ${B.defaultMinutes} minutes; other lengths are priced to match.`;
    $('#before').innerHTML = C.policies.before.map((x) => `<li>${esc(fill(x, D.base))}</li>`).join('');

    const tel = S.phone.replace(/[^\d+]/g, '');
    const contact = `<a href="tel:${esc(tel)}">${esc(S.phone)}</a><br><a href="mailto:${esc(S.email)}">${esc(S.email)}</a>`;
    $('#addr').innerHTML = `<b>${esc(S.name)}</b><br>${esc(S.street)}<br>${esc(S.city)}`;
    $('#parking').textContent = S.parking;
    $('#contact').innerHTML = contact;
    const plan = $('#plan');
    plan.style.gridTemplateColumns = R.map((r) => `minmax(0, ${r.sqft || 1}fr)`).join(' ');
    plan.innerHTML = R.map((r) => `<div class="room"><b>${esc(r.name)}</b><span>${esc(r.detail)}</span>${r.sqft ? `<span>${Number(r.sqft).toLocaleString('en-US')} sq ft</span>` : ''}</div>`).join('')
      + '<div class="lobby"><b>Lobby</b><span>Benches and cubbies for bags and shoes</span></div>';

    $('#ftName').textContent = T.name;
    $('#ftAddr').innerHTML = `${esc(S.name)}<br>${esc(S.street)}, ${esc(S.city)}`;
    $('#ftContact').innerHTML = contact;
    $('#yr').textContent = new Date().getFullYear();
    $('#ftCopy').textContent = C.legal.businessName || T.name;
    $('#smsFine').textContent = `By checking this box you agree to receive appointment texts from ${T.name} at the number above, about 2 to 4 per lesson. Consent isn't required to book. Message and data rates may apply. Reply STOP to opt out, HELP for help.`;
    $('#notesLabel').textContent = `Anything ${T.firstName} should know?`;
  }

  /* ---------- Parts the owner can change from the dashboard: teachers, prices, request rules ---------- */
  const guests = () => D.teachers().filter((t) => !t.owner && t.active !== false);
  function renderLive() {
    const g = guests(), ls = D.lessons();
    const from = Math.min(...ls.map((l) => D.price(l.id, B.defaultMinutes)));
    const hero = [
      ['Lessons from', `${money(from)} for ${B.defaultMinutes} min`],
      ['Ages', T.ages],
      ['Teachers', g.length ? `${T.firstName} and ${g.length} guest ${g.length === 1 ? 'teacher' : 'teachers'}` : T.firstName],
    ];
    $('#hFacts').innerHTML = hero.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('');

    $('#guestsWrap').hidden = !g.length;
    $('#guests').innerHTML = g.map((t) => `<div class="guest"><span class="mono" style="--c:${esc(t.color)}" aria-hidden="true">${esc(t.name.split(' ').map((w) => w[0]).join('').slice(0, 2))}</span>
      <div><b>${esc(t.name)}</b><small>${esc((t.styles || []).join(', '))}</small>${t.bio ? `<p>${esc(t.bio)}</p>` : ''}</div></div>`).join('');

    $('#menu').innerHTML = ls.map((l) => {
      const n = D.nextRate(l);
      return `<li><h3>${esc(l.name)}</h3><span class="lead" aria-hidden="true"></span><span class="price">${money(D.rateNow(l))}</span>
        <p>${esc(l.desc)} <span class="dur">45 min</span>${n ? ` <span class="dur">${money(n.per45)} from ${esc(fmtDate(fromKey(n.from)))}</span>` : ''}</p></li>`;
    }).join('');
    $('#pay').textContent = `${C.payment} 30 minutes is about ${money(D.price(ls[0].id, 30))}, 60 minutes about ${money(D.price(ls[0].id, 60))}.`;

    const hrs = Number(D.db.settings.expiryHours);
    $('#schIntro').textContent = `Pick an open time and send a request. ${T.firstName} confirms it${hrs ? `, and you'll hear back within ${hrs} hours` : ''}. The time is held for you until then.`;
    $('#cancelList').innerHTML = C.policies.cancel.map((x) => `<li>${esc(fill(x, D.base))}</li>`).join('');

    const aw = D.away(), soon = aw && (aw.now || aw.from - Date.now() < 14 * D.DAY), last = aw && addDays(aw.back, -1);
    const note = $('#awayNote');
    note.hidden = !soon;
    if (soon) {
      note.innerHTML = `<b>${esc(T.firstName)} is away ${aw.now ? `until ${esc(fmtDate(last))}` : `${esc(fmtDate(aw.from))} to ${esc(fmtDate(last))}`}.</b> `
        + `${aw.now ? 'Requests' : 'Requests sent then'} are answered after ${esc(T.firstName)} is back on ${esc(fmtDate(aw.back))}${hrs ? `, within ${hrs} hours` : ''}.`
        + `${D.db.settings.autoApproveGuests ? ' Times with a guest teacher are confirmed right away.' : ''}${aw.note ? ` ${esc(aw.note)}` : ''}`;
    }
  }

  /* ---------- Hero: next open lesson ---------- */
  function renderNext() {
    const t0 = today();
    let found = null, week = 0;
    for (let i = 0; i < B.weeksAhead * 7; i++) {
      const open = D.slotsOn(keyOf(addDays(t0, i))).filter((s) => D.stateOf(s).s === 'open');
      if (i < 7) week += open.length;
      if (!found && open.length) found = open[0];
      if (found && i >= 6) break;
    }
    const box = $('#next');
    if (!found) {
      box.innerHTML = `<p class="next-label">Next open lesson</p><p class="next-day">Fully booked</p><p>Every time in the next ${B.weeksAhead} weeks is taken. Call ${esc(S.phone)} to join the waitlist.</p>`;
      return;
    }
    const t = D.teacher(found.teacher), more = week - 1;
    box.innerHTML = `<p class="next-label">Next open lesson</p>
      <p class="next-day">${esc(relDay(D.fromKey(found.date)))}</p>
      <p class="next-time">${fmtTime(found.start)} <span>${found.minutes} min with ${esc(t.short)}, ${esc(D.room(found.room).name)}</span></p>
      <button class="btn red block" type="button" data-slot="${esc(found.id)}">Request this time</button>
      <p class="next-more">${more > 0 ? `${more} more open ${more === 1 ? 'time' : 'times'} in the next 7 days. ` : ''}<a href="#schedule">See the schedule</a></p>`;
  }

  /* ---------- Schedule ---------- */
  let wk = 0, sel = null, who = 'all';
  const shown = (s) => who === 'all' || s.teacher === who;
  const rangeLabel = (mon) => {
    const sun = addDays(mon, 6), md = { month: 'short', day: 'numeric' };
    return `${mon.toLocaleDateString('en-US', md)} – ${sun.getMonth() === mon.getMonth() ? sun.getDate() : sun.toLocaleDateString('en-US', md)}`;
  };

  function renderChips() {
    $('#chips').innerHTML = [{ id: 'all', short: 'Any teacher' }, ...D.teachers().filter((t) => t.active !== false)].map((t) =>
      `<button type="button" data-who="${esc(t.id)}" aria-pressed="${who === t.id}">${t.color ? `<i class="dot" style="--c:${esc(t.color)}"></i>` : ''}${esc(t.short)}</button>`).join('');
  }

  function tagFor(st, s) {
    switch (st.s) {
      case 'open': return `<button type="button" class="req" data-slot="${esc(s.id)}" aria-label="Request ${fmtTime(s.start)} with ${esc(D.teacher(s.teacher).short)} in ${esc(D.room(s.room).name)}">Request</button>`;
      case 'mine': return '<span class="tag mine">Your lesson</span>';
      case 'mine-req': return '<span class="tag minereq">Requested</span>';
      case 'held': return '<span class="tag held">On hold</span>';
      case 'booked': return '<span class="tag booked">Booked</span>';
      case 'class': return '<span class="tag cls">Class</span>';
      case 'closed': return '<span class="tag booked">Closed</span>';
      default: return '';
    }
  }

  function slotRow(s, viewer) {
    const st = D.stateOf(s, viewer), c = clock(s.start), t = D.teacher(s.teacher);
    const what = s.kind === 'class' ? esc(s.label) : `${esc(t.short)}`;
    return `<li class="slot${st.s === 'past' ? ' past' : ''}">
      <div class="tm">${c.hm}<small>${c.ap}</small></div>
      <div class="info"><b><i class="dot" style="--c:${esc(t.color)}"></i>${what}</b><small>${s.minutes} min${s.kind === 'class' ? ` with ${esc(t.short)}` : ''}</small></div>
      <div class="act">${tagFor(st, s)}</div></li>`;
  }

  function renderSchedule() {
    const t0 = today(), mon = addDays(mondayOf(t0), wk * 7), viewer = D.db.session;
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = addDays(mon, i), k = keyOf(d), slots = D.slotsOn(k).filter(shown);
      return { d, k, slots, open: slots.filter((s) => D.stateOf(s).s === 'open').length };
    });
    if (!days.some((x) => x.k === sel)) sel = (days.find((x) => x.d >= t0 && x.open) || days.find((x) => x.d >= t0) || days[0]).k;
    $('#wkLabel').innerHTML = `<b>${wk === 0 ? 'This week' : wk === 1 ? 'Next week' : `In ${wk} weeks`}</b><span>${rangeLabel(mon)}</span>`;
    $('#prevWk').disabled = wk <= 0;
    $('#nextWk').disabled = wk >= B.weeksAhead - 1;
    const strip = $('#days');
    strip.innerHTML = days.map((x) => {
      const past = x.d < t0, note = past ? 'Past' : !x.slots.length ? 'Off' : x.open ? `${x.open} open` : 'Full';
      const cls = ['day', x.k === sel && 'on', past && 'past', (past || !x.open) && 'none'].filter(Boolean).join(' ');
      return `<button type="button" class="${cls}" data-day="${x.k}" aria-pressed="${x.k === sel}" aria-label="${esc(fmtDate(x.d, true))}, ${note}">
        <span>${x.d.toLocaleDateString('en-US', { weekday: 'short' })}</span><b>${x.d.getDate()}</b><small>${note}</small></button>`;
    }).join('');
    const on = strip.querySelector('.on');
    if (on && strip.scrollWidth > strip.clientWidth) strip.scrollLeft = Math.max(0, on.offsetLeft - 16);

    const day = days.find((x) => x.k === sel);
    $('#dayTitle').textContent = fmtDate(day.d, true);
    const roomsEl = $('#rooms');
    roomsEl.style.setProperty('--n', R.length);
    const whoName = who === 'all' ? '' : ` with ${D.teacher(who).short}`;
    roomsEl.innerHTML = R.map((r) => {
      const list = day.slots.filter((s) => s.room === r.id);
      return `<div class="rcol"><div class="rhead"><b>${esc(r.name)}</b><small>${esc(r.detail)}</small></div>
        ${list.length ? `<ul class="slots">${list.map((s) => slotRow(s, viewer)).join('')}</ul>` : `<p class="empty">No times${esc(whoName)} in ${esc(r.name)} this day.</p>`}</div>`;
    }).join('');
  }

  /* ---------- Your lessons ---------- */
  function renderMine() {
    const u = me(), box = $('#mine');
    $('#who').hidden = !u;
    if (!u) { box.hidden = true; return; }
    $('#who').textContent = `Hi, ${firstName(u.name)}`;
    const now = Date.now(), recent = now - 7 * D.DAY;
    const list = D.db.bookings.filter((b) => b.accountId === u.id && D.slot(b.slotId)).map((b) => ({ b, s: D.slot(b.slotId) }))
      .filter(({ b, s }) => (['requested', 'approved'].includes(b.status) && startOf(s) > now) || (['declined', 'expired'].includes(b.status) && new Date(b.decidedAt) > recent))
      .sort((x, y) => startOf(x.s) - startOf(y.s));
    box.hidden = false;
    box.innerHTML = `<div class="mine-head"><h3>Your lessons</h3><span>Signed in as ${esc(u.name)}. <button type="button" class="link" data-act="signout">Sign out</button></span></div>`
      + (list.length ? `<ul>${list.map(({ b, s }) => {
        const st = startOf(s), dn = D.dancer(u, b.dancerId), late = st - now < B.cancelHours * D.HOUR;
        const status = b.status === 'approved' ? '<span class="tag mine">Confirmed</span>' : b.status === 'requested' ? '<span class="tag minereq">Waiting for approval</span>'
          : b.status === 'expired' ? '<span class="tag booked">Expired</span>' : '<span class="tag booked">Not available</span>';
        const dl = b.status === 'requested' ? D.deadline(b) : null;
        const why = b.status === 'declined' && b.ownerNote ? `. ${esc(b.ownerNote)}` : b.status === 'expired' ? ". Not confirmed in time; please pick another time" : dl ? `. Answer by ${esc(fmtStamp(dl.at))}` : '';
        let act = '';
        if (b.status === 'requested') act = `<button type="button" class="btn ghost sm" data-cancel="${esc(b.id)}">Withdraw</button>`;
        else if (b.status === 'approved') act = late ? `<small>Inside ${B.cancelHours} hours: call ${esc(S.phone)}</small>` : `<button type="button" class="btn ghost sm" data-cancel="${esc(b.id)}">Cancel</button>`;
        return `<li><div class="when"><b>${esc(fmtDate(st))}</b><small>${fmtTime(s.start)}, ${s.minutes} min</small></div>
          <div><b>${esc(dn ? dn.name : '')}</b>, ${esc(D.lesson(b.lesson).name)} <span class="muted">${money(D.lessonPrice(b))}</span>
          <small>With ${esc(D.teacher(s.teacher).short)} in ${esc(D.room(s.room).name)}${why}</small></div>
          <div class="mine-act">${status}${act}</div></li>`;
      }).join('')}</ul>` : '<p class="none-yet">No upcoming lessons. Pick an open time below.</p>');
  }

  function cancelBooking(btn) {
    if (btn.dataset.armed) { D.cancel(btn.dataset.cancel, 'family'); renderAll(); return; }
    const label = btn.textContent;
    btn.dataset.armed = '1'; btn.textContent = 'Tap again to confirm'; btn.classList.add('danger');
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.armed; btn.textContent = label; btn.classList.remove('danger'); } }, 4000);
  }

  /* ---------- Request dialog ---------- */
  const dlg = $('#bk'), form = $('#bkForm'), done = $('#bkDone');
  let pending = null, mode = 'new', pickDancer = null, pickLesson = null;

  // Lesson choices with prices for this time, less the family's discount once they're signed in.
  function renderLessons() {
    if (!pending) return;
    const u = me(), s = pending, disc = D.discountOf(u);
    $('#bkLessons').innerHTML = D.lessons().map((l) => {
      const q = D.quote(l.id, s, u);
      return `<label class="opt"><input type="radio" name="lesson" value="${esc(l.id)}"${l.id === pickLesson ? ' checked' : ''}>
        <span><b>${esc(l.name)}</b><small>${s.minutes} min</small></span><em>${q.pct ? `<s>${money(q.list)}</s> ` : ''}${money(q.price)}</em></label>`;
    }).join('') + (disc ? `<p class="small disc">Includes your ${esc(disc.pct)}% discount${disc.reason ? `: ${esc(disc.reason.charAt(0).toLowerCase() + disc.reason.slice(1))}` : ''}.</p>` : '');
  }

  function renderAcct() {
    const u = me();
    $('#acctTabs').hidden = !!u;
    $('#acctNew').hidden = !!u || mode !== 'new';
    $('#acctOld').hidden = !!u || mode !== 'old';
    $('#acctMe').hidden = !u;
    if (u) $('#acctMeText').textContent = `${u.name}, ${u.email}`;
    document.querySelectorAll('#acctTabs [data-mode]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.mode === mode));
    renderLessons();
    const dancers = u ? u.dancers : [];
    if (!dancers.some((d) => d.id === pickDancer)) pickDancer = dancers.length ? dancers[0].id : 'new';
    $('#dancerList').hidden = !dancers.length;
    $('#dancerList').innerHTML = dancers.map((d) => `<label class="opt slim"><input type="radio" name="dancer" value="${esc(d.id)}"${d.id === pickDancer ? ' checked' : ''}><span><b>${esc(d.name)}</b><small>Age ${esc(d.age)}${d.studio ? `, ${esc(d.studio)}` : ''}</small></span></label>`).join('')
      + (dancers.length ? `<label class="opt slim"><input type="radio" name="dancer" value="new"${pickDancer === 'new' ? ' checked' : ''}><span><b>Add another dancer</b></span></label>` : '');
    $('#dancerNew').hidden = pickDancer !== 'new';
    $('#agreeSet').hidden = !!(u && u.agreedAt && u.waiver);
    $('#rSms').checked = !!(u && u.sms);
  }

  function openRequest(slotId) {
    const s = D.slot(slotId);
    if (!s || D.stateOf(s).s !== 'open') return;
    pending = s;
    const st = startOf(s), t = D.teacher(s.teacher);
    $('#bkWhen').textContent = `${fmtDate(st, true)}, ${fmtTime(s.start)}`;
    $('#bkWhere').textContent = `${s.minutes} minutes with ${t.name} in ${D.room(s.room).name}`;
    const aw = D.away(), auto = aw && aw.now && D.db.settings.autoApproveGuests && !t.owner;
    $('#bkNote').hidden = !(aw && aw.now);
    $('#bkNote').textContent = !aw ? '' : auto ? `${T.firstName} is away until ${fmtDate(addDays(aw.back, -1))}, but times with ${t.short} are confirmed right away.`
      : `${T.firstName} is away until ${fmtDate(addDays(aw.back, -1))}. Requests are answered after that.`;
    pickLesson = D.lessons().some((l) => l.id === 'technique') ? 'technique' : D.lessons()[0].id;
    ['#fNotes', '#dName', '#dAge', '#dStudio', '#agSign'].forEach((id) => { $(id).value = ''; });
    ['#agTerms', '#agWaiver'].forEach((id) => { $(id).checked = false; });
    $('#bkErr').textContent = '';
    renderAcct();
    form.hidden = false; done.hidden = true;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  function signIn() {
    const u = D.db.accounts.find((a) => a.email === $('#lEmail').value.trim().toLowerCase());
    if (!u) { $('#bkErr').textContent = 'No account with that email yet. Choose "New here" to make one.'; $('#lEmail').focus(); return; }
    D.db.session = u.id; D.save();
    $('#bkErr').textContent = ''; $('#lPw').value = '';
    pickDancer = null;
    renderAcct(); renderMine(); renderSchedule();
  }

  form.addEventListener('change', (e) => {
    if (e.target.name === 'dancer') { pickDancer = e.target.value; $('#dancerNew').hidden = pickDancer !== 'new'; }
    if (e.target.name === 'lesson') pickLesson = e.target.value;
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fail = (msg, sel2) => { $('#bkErr').textContent = msg; if (sel2) $(sel2).focus(); };
    const val = (s) => $(s).value.trim();
    let u = me(), newAcct = null;
    if (!u && mode === 'new') {
      const email = val('#fEmail').toLowerCase();
      if (!val('#fName')) return fail('Please add your name.', '#fName');
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Please check your email address.', '#fEmail');
      if (val('#fPhone').replace(/\D/g, '').length < 10) return fail('Please add a mobile number with the area code.', '#fPhone');
      if ($('#fPw').value.length < 8) return fail('Choose a password of at least 8 characters.', '#fPw');
      if (D.db.accounts.some((a) => a.email === email)) return fail('That email already has an account. Choose "I have an account".');
      newAcct = { name: val('#fName'), email, phone: val('#fPhone') };
    } else if (!u) {
      return fail('Please sign in first, or choose "New here".', '#lEmail');
    }
    let newDancer = null;
    if (pickDancer === 'new' || !u) {
      const age = Number(val('#dAge'));
      if (!val('#dName')) return fail("Please add the dancer's name.", '#dName');
      if (!age || age < 3 || age > 99) return fail("Please add the dancer's age.", '#dAge');
      newDancer = { name: val('#dName'), age, studio: val('#dStudio') };
    }
    const needsAgree = !(u && u.agreedAt && u.waiver);
    if (needsAgree) {
      if (!$('#agTerms').checked) return fail('Please agree to the booking terms and privacy policy.', '#agTerms');
      if (!$('#agWaiver').checked) return fail('Please read and sign the liability waiver.', '#agWaiver');
      if (val('#agSign').length < 3) return fail('Type your full name to sign the waiver.', '#agSign');
    }
    if (D.stateOf(pending).s !== 'open') return fail('Sorry, that time is no longer open. Please pick another.');

    const now = new Date().toISOString();
    if (newAcct) u = D.upsertAccount({ ...newAcct, created: now });
    u.sms = $('#rSms').checked;
    if (u.sms && !u.smsAt) u.smsAt = now;
    if (needsAgree) { u.agreedAt = now; u.waiver = { name: val('#agSign'), at: now }; }
    const dn = newDancer ? D.addDancer(u, newDancer) : D.dancer(u, pickDancer);
    D.db.session = u.id;
    const lessonId = (form.querySelector('input[name=lesson]:checked') || {}).value || D.lessons()[0].id;
    const res = D.request({ slotId: pending.id, accountId: u.id, dancerId: dn.id, lessonId, notes: val('#fNotes') });
    if (res.error) return fail(res.error);
    ['#fPw', '#lPw'].forEach((id) => { $(id).value = ''; });
    showDone(res.b, u, dn);
    renderAll();
  });

  function showDone(b, u, dn) {
    const s = D.slot(b.slotId), st = startOf(s), l = D.lesson(b.lesson), t = D.teacher(s.teacher);
    const ok = b.status === 'approved', dl = ok ? null : D.deadline(b), aw = D.away();
    $('#dnTitle').textContent = ok ? `Booked for ${firstName(dn.name)}.` : `Request sent for ${firstName(dn.name)}.`;
    $('#dnSum').innerHTML = `<dt>Lesson</dt><dd>${esc(l.name)}, ${money(D.lessonPrice(b))}</dd>
      <dt>When</dt><dd>${esc(fmtDate(st, true))}, ${D.fmtRange(s)}</dd>
      <dt>Teacher</dt><dd>${esc(t.name)}</dd>
      <dt>Where</dt><dd>${esc(D.room(s.room).name)}, ${esc(S.name)}, ${esc(S.street)}</dd>
      <dt>Payment</dt><dd>${esc(C.payment)}</dd>`;
    const send = new Date(st - C.messages.reminderHoursBefore * D.HOUR);
    const ch = u.sms ? 'email and text' : 'email';
    $('#dnNext').innerHTML = [
      ok ? `It's confirmed: ${t.short} teaches this lesson while ${T.firstName} is away. A confirmation is on its way by ${ch}.`
        : `${aw && aw.now ? `${T.firstName} is away until ${fmtDate(addDays(aw.back, -1))} and will answer` : `${T.firstName} reviews the request and answers`} by ${fmtStamp(dl.at)} at the latest. The time is held for you until then.`,
      ok ? 'You can see it any time under Your lessons.' : `You get an answer by ${ch}. If there's no answer in time, the request expires and you're told. You can see the status any time under Your lessons.`,
      `A reminder goes out by ${ch} ${send < new Date() ? 'shortly before the lesson' : fmtStamp(send)}.`,
    ].map((x) => `<li>${esc(x)}</li>`).join('');
    const mail = D.db.outbox.filter((m) => m.channel === 'email' && m.to === u.email).slice(-1)[0];
    $('#dnMail').innerHTML = mail ? `<div class="mail"><small>To ${esc(mail.to)}</small><b>${esc(mail.subject)}</b><p>${esc(mail.body)}</p></div>` : '';
    form.hidden = true; done.hidden = false;
    dlg.scrollTop = 0;
  }

  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  /* ---------- Stage picture ---------- */
  const svg = $('#stage');
  let firstDraw = true;
  function drawStage() {
    const W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    const top = Math.round(Math.min(40, H * 0.17)), edge = H - 16, vx = W / 2, vy = -H * 1.6;
    const xAt = (xb, y) => vx + (xb - vx) * ((y - vy) / (edge - vy));
    const unit = W / 9;
    let s = `<defs>
      <linearGradient id="gFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0a0d"/><stop offset="1" stop-color="#2d2a31"/></linearGradient>
      <linearGradient id="gBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4dc" stop-opacity=".04"/><stop offset="1" stop-color="#fff4dc" stop-opacity=".24"/></linearGradient>
      <radialGradient id="gPool"><stop offset="0" stop-color="#fff8ea" stop-opacity=".92"/><stop offset=".55" stop-color="#ffe9c4" stop-opacity=".38"/><stop offset="1" stop-color="#ffe9c4" stop-opacity="0"/></radialGradient>
      <linearGradient id="gFold" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".4"/><stop offset=".5" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>
    </defs><rect width="${W}" height="${H}" fill="url(#gFloor)"/>`;
    // Marley seams running upstage
    for (let xb = -W * 0.4; xb <= W * 1.4; xb += W / 7) s += `<line x1="${xb.toFixed(1)}" y1="${edge}" x2="${xAt(xb, top).toFixed(1)}" y2="${top}" stroke="#fff" stroke-opacity=".06"/>`;
    // Spotlights
    const py = top + (edge - top) * 0.6;
    [{ x: W * 0.5, r: Math.min(W * 0.15, 200), o: 1 }, { x: W * 0.16, r: Math.min(W * 0.09, 120), o: 0.5 }, { x: W * 0.84, r: Math.min(W * 0.09, 120), o: 0.5 }].forEach((p, i) => {
      const ry = p.r * 0.26;
      s += `<g class="lt" style="animation-delay:${i * 220}ms" opacity="${p.o}"><path d="M${(p.x - 10).toFixed(1)} 0L${(p.x + 10).toFixed(1)} 0L${(p.x + p.r).toFixed(1)} ${py.toFixed(1)}A${p.r.toFixed(1)} ${ry.toFixed(1)} 0 0 1 ${(p.x - p.r).toFixed(1)} ${py.toFixed(1)}Z" fill="url(#gBeam)"/>
        <ellipse cx="${p.x.toFixed(1)}" cy="${py.toFixed(1)}" rx="${p.r.toFixed(1)}" ry="${ry.toFixed(1)}" fill="url(#gPool)"/></g>`;
    });
    // Spike tape marks for a formation (position in stage numbers, depth from upstage 0 to downstage 1)
    [[0, 0.6, '#ff4fa3'], [-2, 0.6, '#ffd23f'], [2, 0.6, '#ffd23f'], [-1, 0.32, '#3fd7ff'], [1, 0.32, '#3fd7ff'], [-3, 0.82, '#ffffff'], [3, 0.82, '#ffffff'], [0, 0.14, '#ff4fa3']].forEach(([n, f, c]) => {
      const y = top + (edge - top) * f, x = xAt(vx + n * unit, y), z = 5 + 7 * f;
      s += `<g fill="${c}" opacity=".9"><rect x="${(x - z).toFixed(1)}" y="${(y - 1.5).toFixed(1)}" width="${(2 * z).toFixed(1)}" height="3"/><rect x="${(x - 1.5).toFixed(1)}" y="${(y - 1.5).toFixed(1)}" width="3" height="${(z * 0.9).toFixed(1)}"/></g>`;
    });
    // Apron edge and stage numbers
    s += `<rect y="${edge}" width="${W}" height="${H - edge}" fill="#060508"/><rect y="${edge - 1}" width="${W}" height="2" fill="#fff" opacity=".2"/>`;
    for (let i = -4; i <= 4; i++) {
      const x = vx + i * unit;
      s += `<rect x="${(x - 1).toFixed(1)}" y="${edge - 24}" width="2" height="7" fill="#fff" opacity=".75"/><text class="num" x="${x.toFixed(1)}" y="${edge - 4}">${Math.abs(i) * 2}</text>`;
    }
    // Curtain valance across the top
    const fw = Math.max(36, W / 22);
    let d = `M0 0H${W}V${top}`;
    for (let x = W; x > -fw; x -= fw) d += `Q${(x - fw / 2).toFixed(1)} ${top + 12} ${(x - fw).toFixed(1)} ${top}`;
    d += 'V0Z';
    s += `<clipPath id="cClip"><path d="${d}"/></clipPath><path class="cur" d="${d}"/><g clip-path="url(#cClip)">`;
    for (let x = 0; x < W; x += fw) s += `<rect x="${x.toFixed(1)}" y="0" width="${fw.toFixed(1)}" height="${top + 14}" fill="url(#gFold)"/>`;
    s += '</g>';
    if (firstDraw) { svg.classList.add('anim'); setTimeout(() => svg.classList.remove('anim'), 3000); firstDraw = false; }
    svg.innerHTML = s;
  }

  /* ---------- Wiring ---------- */
  function renderAll() { renderLive(); renderNext(); renderMine(); renderChips(); renderSchedule(); }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-slot],[data-day],[data-who],[data-cancel],[data-act],[data-mode],[data-close]');
    if (!el) return;
    const ds = el.dataset;
    if (ds.slot) openRequest(ds.slot);
    else if (ds.day) { sel = ds.day; renderSchedule(); }
    else if (ds.who) { who = ds.who; sel = null; renderChips(); renderSchedule(); }
    else if (ds.cancel) cancelBooking(el);
    else if (ds.mode) { mode = ds.mode; renderAcct(); }
    else if ('close' in ds) dlg.close();
    else if (ds.act === 'signout') { D.db.session = null; D.save(); renderAll(); }
    else if (ds.act === 'signin') signIn();
    else if (ds.act === 'switch') { D.db.session = null; D.save(); mode = 'old'; renderAcct(); renderAll(); }
  });
  $('#prevWk').addEventListener('click', () => { if (wk > 0) { wk--; sel = null; renderSchedule(); } });
  $('#nextWk').addEventListener('click', () => { if (wk < B.weeksAhead - 1) { wk++; sel = null; renderSchedule(); } });
  $('#reset').addEventListener('click', (e) => {
    const btn = e.currentTarget;
    if (!btn.dataset.armed) {
      btn.dataset.armed = '1'; btn.textContent = 'Click again to erase all demo data';
      setTimeout(() => { delete btn.dataset.armed; btn.textContent = 'Reset demo data'; }, 4000);
      return;
    }
    D.reset(); renderAll();
    delete btn.dataset.armed; btn.textContent = 'Demo data reset';
  });

  renderStatic();
  renderAll();
  drawStage();
  const stageObserver = new ResizeObserver(drawStage);
  stageObserver.observe(svg);
  D.onChange(renderAll); // the owner approved something in another tab
  setInterval(() => { D.sweep(); renderAll(); }, 60e3); // times close, requests expire
}
