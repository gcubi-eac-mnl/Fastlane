/* Customer profile search, management report with CSV export, audit log, and sample LTO data (FR-049 to FR-053). */

function profV() {
  const s = ($('#ps')?.value || '').toLowerCase();
  let out = '',
    bar = '';
  if (s) {
    const as = db.apps.filter((a) =>
        (a.id + a.owner + a.quote.ds.map((d) => d.n).join()).toLowerCase().includes(s),
      ),
      owners = [
        ...new Set(
          as
            .map((a) => a.owner)
            .concat(
              db.users
                .filter(
                  (u) => (u.email + u.name).toLowerCase().includes(s) && u.role === 'Customer',
                )
                .map((u) => u.email),
            ),
        ),
      ];
    const pg = paged('prof', owners, 10);
    bar = pg.bar;
    out =
      pg.items
        .map(
          (o, i) =>
            `<div class="card">${custHead(o, i)}<b>Applications</b><br>${
              db.apps
                .filter((a) => a.owner === o)
                .map((a) => `${a.id} ${BADGE(a.status)} ${esc(a.quote.make)} ${esc(a.quote.model)}`)
                .join('<br>') || 'None'
            }<br><b>Policies</b><br>${
              db.policies
                .filter((p) => p.owner === o)
                .map((p) => polRow(p))
                .join('<br>') || 'None'
            }<br><b>Payments</b><br>${
              db.payments
                .filter((p) => db.policies.some((x) => x.no === p.policy && x.owner === o))
                .map((p) => `${peso(p.amount)} via ${p.method}, ${when(p.date)}`)
                .join('<br>') || 'None'
            }<br><b>Claims</b><br>${
              db.claims
                .filter((c) => c.owner === o)
                .map((c) => `${c.id}: ${STAGES[c.stage]}`)
                .join('<br>') || 'None'
            }<br><b>Internal notes</b><br>${
              db.notes
                .filter((n) => n.owner === o)
                .map((n) => `<span class="muted">${when(n.t)}, ${esc(n.by)}:</span> ${esc(n.text)}`)
                .join('<br>') || '<span class="muted">No notes yet.</span>'
            }<div class="row"><input id="pn${i}" aria-label="Internal note" placeholder="Add an internal note" style="flex:1"><button class="btn sm" onclick="addNote('${esc(o)}',${i})">Save note</button></div></div>`,
        )
        .join('') || '<div class="card">No match found.</div>';
  }
  return `<div class="card"><h2>Customer profiles</h2><label for="ps">Search by name, email or reference number</label><div class="row"><input id="ps" style="max-width:380px" value="${esc(s)}" onkeydown="if(event.key==='Enter'){pgReset();draw()}"><button class="btn" onclick="pgReset();draw()">Search</button></div></div>${me.role === 'Administrator' ? custAddCard() : ''}${bar}${out}${bar}`;
}

function repV() {
  const ap = db.apps.filter((a) => a.submitted),
    dec = ap.filter((a) => a.decided),
    cl = db.claims.filter((c) => c.stage === 6);
  const avg = (a) => (a.length ? (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : 'n/a');
  const rows = [
    ['Applications submitted', ap.length],
    ['Average underwriting turnaround (hours)', avg(dec.map((a) => hrs(a.submitted, a.decided)))],
    [
      'Document resubmission rate',
      ap.length ? Math.round((ap.filter((a) => a.resub).length / ap.length) * 100) + '%' : 'n/a',
    ],
    [
      'Quote to policy conversion',
      db.quotes.length
        ? Math.round(
            (db.apps.filter((a) => a.status === 'Active').length / db.quotes.length) * 100,
          ) + '%'
        : 'n/a',
    ],
    ['Average claim settlement time (hours)', avg(cl.map((c) => hrs(c.hist[0], c.hist[6])))],
    ['Open claims', db.claims.filter((c) => c.stage < 6).length],
    ['Overdue claims', db.claims.filter(claimLate).length],
  ];
  return `<div class="card"><h2>Management report</h2><table>${rows.map((r) => `<tr><td>${r[0]}</td><td><b>${r[1]}</b></td></tr>`).join('')}</table><button class="btn" onclick="csv()">Export CSV</button><label class="btn line" style="cursor:pointer">Import seed data<input type="file" accept=".json,application/json" hidden onchange="importSeed(this.files[0]);this.value=''"></label><button class="btn line" onclick="if(confirm('Delete all sample data and reset?'))resetAll()">Reset sample data</button></div>`;
}

/* Administrator: load extra sample records from a seed file made by seed/generate-seed.js.
   Only adds records that are missing (matched by email, license number or id). Nothing is overwritten or deleted.
   In browser-only mode it refuses an import that would not fit in browser storage; shared (Supabase) mode has no such limit. */
const SEED_KEYS = {
  users: 'email',
  lto: 'l',
  quotes: 'id',
  apps: 'id',
  policies: 'no',
  payments: 'id',
  sessions: 'sid',
  claims: 'id',
  notifs: 'id',
  audit: 'id',
  notes: 'id',
};
function importSeed(file) {
  if (!file) return;
  const rd = new FileReader();
  rd.onerror = () => toast('Could not read that file.');
  rd.onload = () => {
    let s;
    try {
      s = JSON.parse(rd.result);
    } catch {
      return toast('That file is not valid JSON.');
    }
    if (s?.fastlaneSeed !== 1) return toast('That is not a FastLane seed file.');
    const plan = {};
    let added = 0,
      size = JSON.stringify(db).length;
    for (const [c, k] of Object.entries(SEED_KEYS)) {
      const have = new Set((db[c] || []).map((x) => String(x[k])));
      plan[c] = (Array.isArray(s[c]) ? s[c] : []).filter((x) => x && x[k] && !have.has(String(x[k])));
      added += plan[c].length;
      size += JSON.stringify(plan[c]).length;
    }
    if (!added) return toast('Nothing to import: every record in that file is already here.');
    if (!CLOUD && size > 4.6e6)
      return toast('Too much data for this browser to store. Connect Supabase (see README) and import again.');
    if (!confirm(`Add ${added} records (${Object.entries(plan).filter(([, v]) => v.length).map(([c, v]) => v.length + ' ' + c).join(', ')})?`)) return;
    for (const c of Object.keys(SEED_KEYS)) {
      db[c] = db[c] || [];
      db[c].push(...plan[c]);
      if (['notifs', 'audit', 'notes'].includes(c)) db[c].sort((a, b) => (a.t < b.t ? 1 : a.t > b.t ? -1 : 0)); /* newest first */
    }
    log(`Imported seed data (${added} records)`);
    save();
    toast(`Imported ${added} records.`);
    draw();
  };
  rd.readAsText(file);
}

function csv() {
  const rs = [
    ['Application', 'Owner', 'Status', 'Submitted', 'Decided'],
    ...db.apps.map((a) => [a.id, a.owner, a.status, a.submitted || '', a.decided || '']),
  ];
  const b = new Blob([rs.map((r) => r.join(',')).join('\n')], { type: 'text/csv' }),
    l = document.createElement('a');
  l.href = URL.createObjectURL(b);
  l.download = 'fastlane-report.csv';
  l.click();
}

const auditV = () => {
  const pg = paged('audit', db.audit, 50);
  return `<div class="card"><h2>Audit log</h2>${pg.bar}<div class="wrap"><table><tr><th>When</th><th>User</th><th>Action</th></tr>${pg.items
    .map((a) => `<tr><td>${when(a.t)}</td><td>${esc(a.u)}</td><td>${esc(a.a)}</td></tr>`)
    .join('')}</table></div>${pg.bar}</div>`;
};

/* ---- Administrator: LTO records (add, edit, delete) ----
   The license number is what quotes and applications point to, so it cannot be changed once the record exists. */
const VIOL_MINOR = ['Illegal parking', 'Speeding', 'Disregarding traffic signs'],
  VIOL_MAJOR = ['Reckless driving', 'Beating the red light', 'Drunk driving'];
let ltoEdit = null /* license being edited, or '*' for a new record */,
  ltoDraft = null;
const today = () => new Date().toISOString().slice(0, 10);

function ltoV() {
  const s = ($('#ls')?.value || '').trim().toLowerCase(),
    all = db.lto.filter((r) => !s || (r.l + ' ' + r.n).toLowerCase().includes(s)),
    pg = paged('lto', all, 25),
    L = pg.items;
  return `${ltoForm()}<div class="card"><h2>LTO records (fictitious)</h2>
  <div class="row"><div><label for="ls">Search by license number or name</label><input id="ls" value="${esc(s)}" style="max-width:340px" onkeydown="if(event.key==='Enter'){pgReset();draw()}"></div><button class="btn" onclick="pgReset();draw()">Search</button><button class="btn gold" onclick="ltoStart('*')">Add LTO record</button></div>
  ${pg.bar}
  <div class="wrap"><table><tr><th>License</th><th>Name</th><th>Birthdate</th><th>Status</th><th>Violations</th><th></th></tr>${L.map((r) => `<tr><td>${esc(r.l)}</td><td>${esc(r.n)}${r.gen ? ' <span class="muted">(auto-generated)</span>' : ''}</td><td>${esc(r.d)}</td><td>${BADGE(r.s === 'Valid' ? 'Verified' : r.s)}</td><td>${r.v.map((v) => `${esc(v.c)} (${v.sev}, ${v.dt})`).join('<br>') || 'None'}</td><td><button class="btn line sm" onclick="ltoStart('${esc(r.l)}')">Edit</button><button class="btn line sm" onclick="ltoDelete('${esc(r.l)}')">Delete</button></td></tr>`).join('') || '<tr><td colspan="6">No records match.</td></tr>'}</table></div>${pg.bar}</div>`;
}

function ltoForm() {
  if (!ltoEdit) return '';
  const d = ltoDraft,
    isNew = ltoEdit === '*';
  return `<div class="card"><h2>${isNew ? 'Add LTO record' : 'Edit LTO record ' + esc(ltoEdit)}</h2>
  <div class="g"><div><label for="le_l">License number</label><input id="le_l" value="${esc(d.l)}" placeholder="N01-23-000001" ${isNew ? '' : 'disabled'}></div>
  <div><label for="le_n">Full name</label><input id="le_n" value="${esc(d.n)}"></div>
  <div><label for="le_d">Birthdate</label><input id="le_d" type="date" max="${today()}" value="${esc(d.d)}"></div>
  <div><label for="le_s">License status</label><select id="le_s">${['Valid', 'Suspended'].map((x) => `<option ${x === d.s ? 'selected' : ''}>${x}</option>`).join('')}</select></div></div>
  <h3>Violations</h3>${d.v.map((v, i) => `<div class="row" style="margin-bottom:.3rem"><span style="flex:1">${esc(v.c)} (${v.sev}, ${esc(v.dt)})</span><button class="btn line sm" onclick="ltoDelViol(${i})">Remove</button></div>`).join('') || '<p class="muted">None.</p>'}
  <div class="row"><div><label for="le_vc">Add a violation</label><select id="le_vc">${[...VIOL_MINOR, ...VIOL_MAJOR].map((c) => `<option>${c}</option>`).join('')}</select></div><div><label for="le_vd">Date</label><input id="le_vd" type="date" max="${today()}" value="${today()}"></div><button class="btn line sm" onclick="ltoAddViol()">Add violation</button></div>
  <p><button class="btn gold" onclick="ltoSave()">Save</button> <button class="btn line" onclick="ltoCancel()">Cancel</button></p>
  <p class="muted">Changes apply to future driver checks. Saved quotes and applications keep the results they already have.</p></div>`;
}

function ltoStart(l) {
  ltoEdit = l;
  const r = l === '*' ? null : ltoFind(l);
  ltoDraft = r
    ? { l: r.l, n: r.n, d: r.d, s: r.s, v: r.v.map((x) => ({ ...x })) }
    : { l: '', n: '', d: '', s: 'Valid', v: [] };
  draw();
  window.scrollTo?.(0, 0);
}
/* copy what is typed in the form into the draft, so Add / Remove violation do not lose it */
function ltoSync() {
  if (!ltoDraft || !$('#le_n')) return;
  if (ltoEdit === '*') ltoDraft.l = $('#le_l').value.trim().toUpperCase();
  ltoDraft.n = $('#le_n').value;
  ltoDraft.d = $('#le_d').value;
  ltoDraft.s = $('#le_s').value;
}
function ltoAddViol() {
  ltoSync();
  const c = $('#le_vc').value,
    dt = $('#le_vd').value;
  if (!dt || dt > today()) return toast('Enter a violation date that is not in the future.');
  ltoDraft.v.push({ c, sev: VIOL_MAJOR.includes(c) ? 'major' : 'minor', dt });
  ltoDraft.v.sort((a, b) => (a.dt < b.dt ? -1 : a.dt > b.dt ? 1 : 0));
  draw();
}
function ltoDelViol(i) {
  ltoSync();
  ltoDraft.v.splice(i, 1);
  draw();
}
function ltoCancel() {
  ltoEdit = ltoDraft = null;
  draw();
}
function ltoSave() {
  ltoSync();
  const d = ltoDraft,
    isNew = ltoEdit === '*';
  if (isNew) {
    if (!/^[A-Z]\d{2}-\d{2}-\d{6}$/.test(d.l)) return toast('License format is N01-23-000001.');
    if (ltoFind(d.l)) return toast('That license number already exists.');
  }
  if (d.n.trim().length < 2) return toast('Enter the full name.');
  if (!d.d || d.d > today()) return toast('Enter a valid birthdate.');
  if ((Date.now() - new Date(d.d)) / (365.25 * 864e5) < 18)
    return toast('A license holder must be at least 18 years old.');
  if (isNew) {
    db.lto.push({ l: d.l, n: d.n.trim(), d: d.d, s: d.s, v: d.v });
    log('Added LTO record ' + d.l);
  } else {
    Object.assign(ltoFind(ltoEdit), { n: d.n.trim(), d: d.d, s: d.s, v: d.v });
    log('Edited LTO record ' + ltoEdit);
  }
  ltoEdit = ltoDraft = null;
  save();
  toast('LTO record saved.');
  draw();
}
function ltoDelete(l) {
  const used =
    db.quotes.filter((q) => q.q.drivers.some((x) => x.l === l)).length +
    db.apps.filter((a) => a.quote.drivers.some((x) => x.l === l)).length;
  if (used)
    return toast(`Cannot delete: this license is used on ${used} quote/application records.`);
  if (!confirm(`Delete LTO record ${l}?`)) return;
  db.lto.splice(
    db.lto.findIndex((r) => r.l === l),
    1,
  );
  log('Deleted LTO record ' + l);
  save();
  draw();
}

/* ---- Administrator: customer accounts (add, edit name, deactivate, delete) ----
   The email is what every quote, application and claim points to, so it cannot be changed. */
let custEdit = null;

function custHead(o, i) {
  const u = db.users.find((x) => x.email === o),
    admin = me.role === 'Administrator';
  if (admin && u && custEdit === o)
    return `<h3>${esc(o)}</h3><div class="row"><div><label for="cn${i}">Full name</label><input id="cn${i}" value="${esc(u.name)}" style="min-width:260px"></div><div><label for="ce${i}">Email</label><input id="ce${i}" type="email" value="${esc(u.email)}" style="min-width:260px"></div><button class="btn gold sm" onclick="custSave('${esc(o)}',${i})">Save</button><button class="btn line sm" onclick="custEdit=null;draw()">Cancel</button></div>`;
  return `<h3>${u ? esc(u.name) + ' ' : ''}<span class="muted">${esc(o)}</span> ${u?.active === false ? '<span class="b bad">Deactivated</span>' : ''}</h3>${
    admin && u
      ? `<div class="row" style="margin-bottom:.5rem"><button class="btn line sm" onclick="custEdit='${esc(o)}';draw()">Edit name / email</button><button class="btn line sm" onclick="adminResetPassword('${esc(o)}')">Reset password</button><button class="btn line sm" onclick="custToggle('${esc(o)}')">${u.active === false ? 'Activate' : 'Deactivate'}</button><button class="btn line sm" onclick="custDelete('${esc(o)}')">Delete</button></div>`
      : ''
  }`;
}
function custSave(email, i) {
  if (me.role !== 'Administrator') return;
  const n = $('#cn' + i).value.trim(),
    u = db.users.find((x) => x.email === email);
  const e = $('#ce' + i).value.trim().toLowerCase();
  if (n.length < 2) return toast('Enter the full name.');
  if (!validEmail(e)) return toast('Enter a valid email.');
  if (e !== email) {
    if (db.users.some((x) => x.email === e)) return toast('That email is already registered.');
    log(`Changed customer email ${email} to ${e}`);
    renameEmail(email, e);
  }
  log(`Renamed customer ${e}: ${u.name} to ${n}`);
  u.name = n;
  custEdit = null;
  save();
  toast('Customer saved.');
  draw();
}
function custToggle(email) {
  if (me.role !== 'Administrator') return;
  const u = db.users.find((x) => x.email === email);
  u.active = u.active === false;
  log(`${u.active ? 'Activated' : 'Deactivated'} account ${email}`);
  save();
  draw();
}
function custDelete(email) {
  if (me.role !== 'Administrator') return;
  const n =
    db.quotes.filter((x) => x.owner === email).length +
    db.apps.filter((x) => x.owner === email).length +
    db.claims.filter((x) => x.owner === email).length +
    db.notes.filter((x) => x.owner === email).length;
  if (n)
    return toast(`Cannot delete: this customer has ${n} quote, application, claim or note records. Deactivate the account instead.`);
  if (!confirm(`Delete customer ${email}?`)) return;
  db.users.splice(
    db.users.findIndex((x) => x.email === email),
    1,
  );
  for (let i = db.notifs.length - 1; i >= 0; i--) if (db.notifs[i].to === email) db.notifs.splice(i, 1);
  log('Deleted customer ' + email);
  save();
  draw();
}
const custAddCard = () =>
  `<div class="card"><h2>Add a customer</h2><div class="g"><div><label for="nc_n">Full name</label><input id="nc_n"></div><div><label for="nc_e">Email</label><input id="nc_e" type="email"></div><div><label for="nc_p">Temporary password (8+ characters)</label><input id="nc_p" type="password" autocomplete="new-password"></div></div><button class="btn gold" onclick="custAdd()">Create customer</button> <span class="muted">The customer must choose their own password at first login.</span></div>`;
async function custAdd() {
  if (me.role !== 'Administrator') return;
  const n = $('#nc_n').value.trim(),
    e = $('#nc_e').value.trim().toLowerCase(),
    p = $('#nc_p').value;
  if (n.length < 2 || !/^\S+@\S+\.\S+$/.test(e) || p.length < 8)
    return toast('Enter a name, a valid email and a password of 8+ characters.');
  if (db.users.some((x) => x.email === e)) return toast('That email is already registered.');
  db.users.push({ email: e, name: n, role: 'Customer', pw: await hashPw(p), mustChange: true });
  log('Created Customer account ' + e);
  save();
  toast('Customer created.');
  draw();
}

/* FR-049: internal staff notes on a customer. Customers never see these. */
function addNote(owner, i) {
  const t = $('#pn' + i).value.trim();
  if (!t) return;
  db.notes.unshift({ owner, by: me.name, text: t, t: now() });
  log('Added note on ' + owner);
  draw();
}


/* ---- Administrator: policies (edit, cancel / reinstate, delete) ---- */
let polEdit = null;
function polRow(p) {
  const admin = me.role === 'Administrator',
    head = `${p.no} ${BADGE(p.status)} ${esc(p.vehicle)}, ${esc(p.cover)}, ${peso(p.total)}`;
  if (!admin) return head;
  if (polEdit === p.no)
    return `<div class="row">${p.no}<input id="pe_v" aria-label="Vehicle" value="${esc(p.vehicle)}"><select id="pe_c" aria-label="Coverage">${['Comprehensive', 'Third-Party Liability'].map((c) => `<option ${c === p.cover ? 'selected' : ''}>${c}</option>`).join('')}</select><input id="pe_t" type="number" min="0" step="0.01" aria-label="Annual total" value="${p.total}"><button class="btn gold sm" onclick="polSave('${p.no}')">Save</button><button class="btn line sm" onclick="polEdit=null;draw()">Cancel</button></div>`;
  return `${head} <button class="btn line sm" onclick="polEdit='${p.no}';draw()">Edit</button><button class="btn line sm" onclick="polCancel('${p.no}')">${p.status === 'Cancelled' ? 'Reinstate' : 'Cancel policy'}</button><button class="btn line sm" onclick="polDelete('${p.no}')">Delete</button>`;
}
function polSave(no) {
  if (me.role !== 'Administrator') return;
  const p = db.policies.find((x) => x.no === no),
    v = $('#pe_v').value.trim(),
    t = parseFloat($('#pe_t').value);
  if (!v || !(t >= 0)) return toast('Enter the vehicle and a valid total.');
  log(`Edited policy ${no}: ${p.vehicle}/${p.cover}/${p.total} to ${v}/${$('#pe_c').value}/${t}`);
  Object.assign(p, { vehicle: v, cover: $('#pe_c').value, total: t });
  polEdit = null;
  save();
  toast('Policy saved.');
  draw();
}
function polCancel(no) {
  if (me.role !== 'Administrator') return;
  const p = db.policies.find((x) => x.no === no),
    undo = p.status === 'Cancelled';
  if (!confirm(`${undo ? 'Reinstate' : 'Cancel'} policy ${no}?`)) return;
  if (undo) p.status = p.prevStatus || 'Active';
  else {
    p.prevStatus = p.status;
    p.status = 'Cancelled';
  }
  log(`${undo ? 'Reinstated' : 'Cancelled'} policy ${no}`);
  notify(p.owner, `Your policy ${no} was ${undo ? 'reinstated' : 'cancelled'}.`);
  save();
  draw();
}
function polDelete(no) {
  if (me.role !== 'Administrator') return;
  const n = db.payments.filter((x) => x.policy === no).length + db.claims.filter((x) => x.policy === no).length;
  if (n) return toast(`Cannot delete: ${n} payment or claim record(s) use this policy. Cancel it instead.`);
  if (!confirm(`Delete policy ${no}?`)) return;
  db.policies.splice(db.policies.findIndex((x) => x.no === no), 1);
  log('Deleted policy ' + no);
  save();
  draw();
}
