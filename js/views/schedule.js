/* Inspection scheduling. The customer and the claims officer each mark on a calendar the days they are free.
   Days both of them marked are "shared days". The officer confirms one shared day and a time, and the
   claim can then move to Inspection Scheduled. Used by the claim card in claims.js.

   Saved on the claim as:
   c.sched = { cust: ['2026-12-21', ...], off: [...], custAt, offAt, date: '2026-12-22', time: '10:00', by, at }
   Dates are Manila calendar days written as YYYY-MM-DD. */

const SCHED_AHEAD = 60; /* how many days ahead a day can be picked, starting tomorrow */
const SCHED_TIMES = ['09:00', '10:00', '11:00', '13:00', '14:00', '15:00', '16:00'];

/* Unsaved picks live here (not in the page), so a screen refresh from another computer does not wipe them */
const schedDraft = {}; /* "claimId|email" -> Set of days */
const schedMonthOf = {}; /* claimId -> 'YYYY-MM' being shown */
const schedPicks = {}; /* claimId -> { d, t } officer's chosen day and time, before confirming */

/* ---- date helpers (UTC arithmetic on plain dates, so time zones and daylight saving cannot shift a day) ---- */
const manilaToday = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Manila' });
const dayAdd = (s, n) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};
const dayLabel = (s) =>
  new Date(s + 'T00:00:00Z').toLocaleDateString('en-PH', {
    timeZone: 'UTC',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
const timeLabel = (t) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const schedWhen = (s) => `${dayLabel(s.date)}, ${timeLabel(s.time || SCHED_TIMES[1])}`;
const pad2 = (n) => String(n).padStart(2, '0');

const schedRange = () => [dayAdd(manilaToday(), 1), dayAdd(manilaToday(), SCHED_AHEAD)];
const inRange = (d) => {
  const [a, b] = schedRange();
  return d >= a && d <= b;
};

/* ---- who is looking, and what they have picked ---- */
const schedSide = () => (me.role === 'Customer' ? 'cust' : me.role === 'Claims Officer' ? 'off' : '');
const schedCan = (c) => {
  const side = schedSide();
  if (!side || ![1, 2].includes(c.stage)) return false;
  return side === 'cust' ? c.owner === me.email : c.officer === me.name;
};
const schedSaved = (c, side) => (c.sched?.[side] || []).filter(inRange);
const schedMine = (c) => {
  const k = c.id + '|' + me.email;
  return (schedDraft[k] ||= new Set(schedSaved(c, schedSide())));
};
const schedShared = (c) => {
  const off = new Set(schedSaved(c, 'off'));
  return schedSaved(c, 'cust')
    .filter((d) => off.has(d))
    .sort();
};
const schedDirty = (c) => {
  const mine = [...schedMine(c)].sort().join(),
    saved = [...schedSaved(c, schedSide())].sort().join();
  return mine !== saved;
};
const schedChoice = (c, sh) => {
  const p = schedPicks[c.id] || {};
  return {
    d: sh.includes(p.d) ? p.d : sh.includes(c.sched?.date) ? c.sched.date : sh[0],
    t: SCHED_TIMES.includes(p.t) ? p.t : c.sched?.time || SCHED_TIMES[1],
  };
};

/* ---- the calendar ---- */
function calMonth(c) {
  const [first, last] = schedRange(),
    ym = schedMonthOf[c.id] || first.slice(0, 7),
    [y, m] = ym.split('-').map(Number),
    lead = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(),
    days = new Date(Date.UTC(y, m, 0)).getUTCDate(),
    side = schedSide(),
    mine = schedMine(c),
    theirs = new Set(schedSaved(c, side === 'cust' ? 'off' : 'cust')),
    them = side === 'cust' ? 'Your claims officer' : 'The customer';
  const cells = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
    .map((w) => `<div class="wd" aria-hidden="true">${w}</div>`)
    .concat(Array.from({ length: lead }, () => '<span></span>'));
  for (let d = 1; d <= days; d++) {
    const ds = `${y}-${pad2(m)}-${pad2(d)}`,
      ok = ds >= first && ds <= last,
      my = mine.has(ds),
      th = theirs.has(ds),
      cf = c.sched?.date === ds,
      cls = [my && 'mine', th && 'theirs', my && th && 'both', cf && 'conf'].filter(Boolean).join(' '),
      label = [
        dayLabel(ds),
        my ? 'you are available' : '',
        th ? them + ' is available' : '',
        cf ? 'confirmed inspection day' : '',
      ]
        .filter(Boolean)
        .join(', ');
    cells.push(
      `<button type="button" class="cal-d ${cls}" data-cal="${c.id}:${ds}" aria-pressed="${my}" aria-label="${esc(label)}" ${ok ? '' : 'disabled'} onclick="schedToggle('${c.id}','${ds}')">${d}</button>`,
    );
  }
  const title = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-PH', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  });
  return `<div class="cal-head"><button type="button" class="btn line sm" aria-label="Previous month" ${ym <= first.slice(0, 7) ? 'disabled' : ''} onclick="schedNav('${c.id}',-1)">&lsaquo;</button><b aria-live="polite">${title}</b><button type="button" class="btn line sm" aria-label="Next month" ${ym >= last.slice(0, 7) ? 'disabled' : ''} onclick="schedNav('${c.id}',1)">&rsaquo;</button></div>
<div class="cal" role="group" aria-label="${title}">${cells.join('')}</div>
<div class="cal-key"><span><i style="background:var(--navy)"></i>Days you picked</span><span><i style="background:#fff;position:relative"><em class="cal-dot"></em></i>${them} picked</span><span><i style="background:var(--ok)"></i>Both free</span><span><i style="box-shadow:0 0 0 2px var(--gold);background:#fff"></i>Confirmed</span></div>`;
}

/* The panel shown inside a claim card while the claim is Acknowledged or Inspection Scheduled */
function schedPanel(c) {
  if (!schedCan(c)) return '';
  const side = schedSide(),
    s = c.sched || {},
    dirty = schedDirty(c),
    officer = side === 'off';
  const banner = s.date
    ? `<p><span class="b ok">Inspection confirmed</span> <b>${esc(schedWhen(s))}</b>${officer ? '' : ` with ${esc(c.officer)}`}</p>`
    : '';
  const intro = officer
    ? 'Tap the days you can do the inspection, then press Save. Days the customer also picked turn green.'
    : s.date
      ? 'Need a different day? Tap the days you can do, press Save, then pick a shared day below to reschedule. Your claims officer is notified.'
      : 'Tap the days you can bring the vehicle for inspection, then press Save. Your claims officer will confirm one day you both picked.';
  return `<div class="sched"><h3>${s.date ? 'Change the inspection date' : 'Pick inspection dates'}</h3>${banner}<p class="muted">${intro}</p>
${calMonth(c)}
<div><button class="btn gold sm" ${dirty ? '' : 'disabled'} onclick="schedSave('${c.id}')">Save my days</button>${dirty ? `<button class="btn line sm" onclick="schedDiscard('${c.id}')">Discard changes</button><span class="muted">You have unsaved changes.</span>` : ''}</div>
${officer || s.date ? schedConfirmBlock(c, dirty) : schedStatusLine(c)}</div>`;
}

/* Customer: what is still needed */
function schedStatusLine(c) {
  const mine = schedSaved(c, 'cust').length,
    sh = schedShared(c).length;
  if (!mine) return '<p class="muted">You have not saved any days yet.</p>';
  if (c.sched?.date) return '';
  if (!schedSaved(c, 'off').length)
    return `<p class="muted">Your days are saved. Waiting for ${esc(c.officer)} to pick days.</p>`;
  return sh
    ? `<p class="muted">${sh} shared day(s). Waiting for ${esc(c.officer)} to confirm one.</p>`
    : '<p class="muted">No shared days yet. Add more days so your officer can find a match.</p>';
}

/* Choose one of the shared days and a time. The officer can always do this; the customer can once a date is
   confirmed (to reschedule). */
function schedConfirmBlock(c, dirty) {
  const officer = schedSide() === 'off',
    them = officer ? 'the customer' : esc(c.officer),
    mine = schedSide(),
    other = officer ? 'cust' : 'off';
  if (dirty) return '<p class="muted">Save your days to see which days you share with ' + them + '.</p>';
  if (!schedSaved(c, other).length) return `<p class="muted">Waiting for ${them} to pick days.</p>`;
  if (!schedSaved(c, mine).length) return '<p class="muted">Pick and save your own free days to see shared days.</p>';
  const sh = schedShared(c);
  if (!sh.length)
    return `<p class="muted">No shared days yet. Add more days, or ask ${them} to add more.</p>`;
  const ch = schedChoice(c, sh);
  return `<h4 style="margin:.8rem 0 .2rem">${c.sched?.date ? 'Reschedule the inspection' : 'Confirm the inspection'}</h4><div class="row">
<div><label for="sd${c.id}">Shared day</label><select id="sd${c.id}" style="width:auto" onchange="schedPick('${c.id}','d',this.value)">${sh.map((d) => `<option value="${d}" ${d === ch.d ? 'selected' : ''}>${esc(dayLabel(d))}</option>`).join('')}</select></div>
<div><label for="st${c.id}">Time</label><select id="st${c.id}" style="width:auto" onchange="schedPick('${c.id}','t',this.value)">${SCHED_TIMES.map((t) => `<option value="${t}" ${t === ch.t ? 'selected' : ''}>${timeLabel(t)}</option>`).join('')}</select></div>
<button class="btn gold" onclick="schedConfirm('${c.id}')">${c.sched?.date ? 'Reschedule' : 'Confirm inspection'}</button></div>`;
}

/* ---- actions ---- */
const schedClaim = (id) => {
  const c = db.claims.find((x) => x.id === id);
  return c && schedCan(c) ? c : null;
};

function schedToggle(id, d) {
  const c = schedClaim(id);
  if (!c || !inRange(d)) return;
  const mine = schedMine(c);
  mine.has(d) ? mine.delete(d) : mine.add(d);
  draw();
  document.querySelector(`[data-cal="${id}:${d}"]`)?.focus(); /* keep keyboard focus on the day just pressed */
}

function schedNav(id, delta) {
  const c = schedClaim(id);
  if (!c) return;
  const [first, last] = schedRange(),
    [y, m] = (schedMonthOf[id] || first.slice(0, 7)).split('-').map(Number),
    ym = new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
  if (ym < first.slice(0, 7) || ym > last.slice(0, 7)) return;
  schedMonthOf[id] = ym;
  draw();
}

function schedDiscard(id) {
  const c = schedClaim(id);
  if (!c) return;
  delete schedDraft[id + '|' + me.email];
  draw();
}

function schedSave(id) {
  const c = schedClaim(id),
    side = schedSide();
  if (!c) return;
  const picks = [...schedMine(c)].filter(inRange).sort();
  if (!picks.length) return toast('Pick at least one day first.');
  c.sched ||= {};
  c.sched[side] = picks;
  c.sched[side + 'At'] = now();
  const other = side === 'cust' ? db.users.find((u) => u.name === c.officer)?.email : c.owner;
  log(`Saved inspection days on ${id}`);
  if (other) notify(other, `${me.name} picked available inspection days for claim ${id}.`);
  save();
  toast('Your days are saved.');
  draw();
}

function schedPick(id, k, v) {
  (schedPicks[id] ||= {})[k] = v;
}

function schedConfirm(id) {
  const c = schedClaim(id);
  if (!c) return;
  const officer = me.role === 'Claims Officer';
  if (!officer && !c.sched?.date) return; /* the customer can reschedule, but the officer confirms the first date */
  const sh = schedShared(c);
  if (!sh.length) return toast('There is no shared day to confirm.');
  const { d, t } = schedChoice(c, sh),
    first = !c.sched.date;
  if (!first && c.sched.date === d && c.sched.time === t) return toast('That is already the inspection time.');
  const clash = db.claims.find(
    (x) => x.id !== id && x.officer === c.officer && x.stage <= 2 && x.sched?.date === d && x.sched?.time === t,
  );
  if (clash)
    return toast(
      officer
        ? `You already have an inspection (${clash.id}) at that time. Pick another time.`
        : 'That time is already taken. Pick another time.',
    );
  Object.assign(c.sched, { date: d, time: t, by: me.name, at: now() });
  log(`${first ? 'Confirmed' : 'Rescheduled'} inspection on ${id}: ${d} ${t}`);
  const to = officer ? c.owner : db.users.find((u) => u.name === c.officer)?.email;
  if (to)
    notify(
      to,
      `Inspection for claim ${id} is ${first ? 'scheduled' : 'rescheduled' + (officer ? '' : ' by the customer')} for ${schedWhen(c.sched)}.`,
    );
  save();
  toast(first ? 'Inspection confirmed. The customer was notified.' : 'Inspection rescheduled. The other person was notified.');
  draw();
}
