#!/usr/bin/env node
/* FastLane seed generator.
   Run from the repo root:   node seed/generate-seed.js
   Writes seed/fastlane-seed.json, which an Administrator loads from Reports -> "Import seed data".

   It does not invent prices or verification results. It loads the app's own js/rules.js and runs the real
   calc() for every quote, and takes the starting records and claim stages from js/store.js and js/config.js.
   Output is deterministic (fixed random seed), and "now" is fixed to 2026-12-16 so every timestamp is in the past. */
'use strict';
const fs = require('fs'),
  path = require('path'),
  vm = require('vm'),
  crypto = require('crypto');

const JS = path.join(__dirname, '..', 'js');
const read = (f) => fs.readFileSync(path.join(JS, f), 'utf8');

/* ---------------- random helpers ---------------- */
function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = mulberry32(20261216);
const rnd = (a = 0, b = 1) => a + R() * (b - a);
const int = (a, b) => Math.floor(rnd(a, b + 1));
const pick = (a) => a[Math.floor(R() * a.length)];
const chance = (p) => R() < p;
const wpick = (pairs) => {
  let x = R() * pairs.reduce((s, p) => s + p[1], 0);
  for (const [v, w] of pairs) if ((x -= w) < 0) return v;
  return pairs[pairs.length - 1][0];
};
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(R() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pad = (n, w = 2) => String(n).padStart(w, '0');

/* ---------------- time ---------------- */
const NOW = Date.parse('2026-12-16T02:00:00Z'); /* 10:00 in Manila */
const H = 3600e3,
  D = 24 * H,
  MIN = 60e3;
const T0 = Date.parse('2025-12-17T00:00:00Z');
const iso = (ms) => new Date(ms).toISOString();
const manilaLocal = (ms) => new Date(ms + 8 * H).toISOString().slice(0, 16); /* datetime-local value */

/* ---------------- load the app's own code ---------------- */
const ctx0 = vm.createContext({});
vm.runInContext(read('config.js'), ctx0);
vm.runInContext(read('store.js'), ctx0);
const seedBase = JSON.parse(JSON.stringify(vm.runInContext("seedData('')", ctx0)));
const STAGES = JSON.parse(JSON.stringify(vm.runInContext('STAGES', ctx0)));
const REASONS = JSON.parse(JSON.stringify(vm.runInContext('REASONS', ctx0)));

class FDate extends Date {
  constructor(...a) {
    a.length ? super(...a) : super(NOW);
  }
  static now() {
    return NOW;
  }
}
const M = Object.create(Math);
M.random = R;
const db0 = {
  vig: seedBase.vig,
  rules: { perMajor: 0.05, cap: 0.3, threshold: 3, years: 3 },
  lto: seedBase.lto,
};
const SAMPLE_LTO = clone0(seedBase.lto); /* the 6 records every install already has */
function clone0(x) {
  return JSON.parse(JSON.stringify(x));
}
const ctx = vm.createContext({ db: db0, save() {}, Math: M, Date: FDate, console });
vm.runInContext(read('rules.js'), ctx, { filename: 'rules.js' });
const calc = vm.runInContext('calc', ctx),
  reqDocs = vm.runInContext('reqDocs', ctx);
const clone = (x) => JSON.parse(JSON.stringify(x));

/* ---------------- names, vehicles, text ---------------- */
const FEMALE = `Maria,Ana,Carla,Angelica,Jasmine,Katrina,Bea,Patricia,Rhea,Michelle,Jennifer,Joanna,Mary Grace,Kristine,Camille,Danica,Isabel,Lorraine,Nicole,Pauline,Rochelle,Sheila,Trixie,Vanessa,Yvonne,Andrea,Bianca,Cheska,Diane,Erika,Frances,Gwen,Hazel,Irene,Janine,Kaye,Liza,Mica,Nina,Olivia,Pia,Raissa,Sofia,Tricia,Valerie,Wendy,Zarah,Aileen,Beatriz,Cecilia,Divina,Elaine,Gina,Helen,Imelda,Jocelyn,Karen,Lourdes,Marites,Norma,Rowena,Susan,Teresita,Charmaine,Dolores,Elena,Flordeliza,Giselle`.split(',');
const MALE = `Juan,Jose,Mark,John Paul,Miguel,Carlo,Rafael,Gabriel,Daniel,Paolo,Joshua,Christian,Jericho,Kevin,Ryan,Francis,Jerome,Patrick,Nathan,Anton,Bryan,Cedric,Dennis,Edgar,Felix,Gerald,Harold,Ian,Jomar,Kenneth,Leo,Marvin,Nico,Oscar,Raymond,Stephen,Tristan,Vincent,Warren,Albert,Benjie,Carlos,Dante,Eduardo,Fernando,Gil,Henry,Ignacio,Jun,Ramon,Roberto,Romeo,Rodel,Rolando,Arnel,Allan,Noel,Manuel,Ricardo,Antonio,Alfredo,Ferdinand,Emmanuel,Jayson,Lorenzo,Mario,Adrian,Benedict,Clarence,Darwin`.split(',');
const SURN = `Santos,Reyes,Cruz,Bautista,Ocampo,Garcia,Mendoza,Torres,Tomas,Andrada,Castillo,Flores,Villanueva,Ramos,Aquino,Castro,Rivera,Gonzales,Dela Cruz,Dela Rosa,De Guzman,Hernandez,Lopez,Fernandez,Navarro,Salazar,Domingo,Marquez,Pascual,Enriquez,Soriano,Valdez,Aguilar,Manalo,Sison,Velasco,Padilla,Mercado,Rosales,Dizon,Cortez,Alvarez,Tan,Lim,Sy,Chua,Ong,Go,Uy,Yap,Lazaro,Ignacio,Policarpio,Miranda,Tolentino,Panganiban,Lacson,Macaraeg,Gutierrez,Zamora,Abad,Abella,Acosta,Adriano,Agbayani,Alcantara,Alonzo,Ambrosio,Arellano,Arroyo,Atienza,Baluyot,Bernardo,Buenaventura,Cabrera,Calderon,Camacho,Carandang,Carpio,Concepcion,Corpuz,Cuevas,David,Delos Santos,Diaz,Espiritu,Estrada,Evangelista,Fajardo,Francisco,Galang,Guevarra,Gomez,Herrera,Jimenez,Javier,Lagman,Legaspi,Liwanag,Madrid,Maglaya,Malonzo,Medina,Montoya,Natividad,Nepomuceno,Olivares,Pangilinan,Perez,Quizon,Quiambao,Ramirez,Roque,Salvador,Samonte,Serrano,Sarmiento,Tagle,Tejada,Trinidad,Umali,Valencia,Vergara,Villar,Yulo,Zabala`.split(',');

/* [make, model, class, new price]. Classes decide which vehicle group (VIG) the value lands in. */
const MODELS = {
  e: [['Toyota', 'Wigo', 650e3], ['Toyota', 'Vios', 900e3], ['Honda', 'Brio', 750e3], ['Mitsubishi', 'Mirage', 700e3], ['Suzuki', 'Celerio', 600e3], ['Suzuki', 'Dzire', 800e3], ['Nissan', 'Almera', 950e3], ['Hyundai', 'Accent', 900e3], ['Kia', 'Soluto', 700e3], ['Honda', 'City', 1100e3], ['Mitsubishi', 'Xpander', 1100e3], ['Suzuki', 'Ertiga', 1000e3], ['Toyota', 'Avanza', 1000e3], ['Toyota', 'Raize', 900e3], ['Kia', 'Picanto', 750e3]],
  s: [['Toyota', 'Innova', 1500e3], ['Toyota', 'Corolla Altis', 1500e3], ['Honda', 'Civic', 1800e3], ['Mazda', '3', 1700e3], ['Hyundai', 'Tucson', 1900e3], ['Kia', 'Seltos', 1400e3], ['Ford', 'Territory', 1600e3], ['Mitsubishi', 'Montero Sport', 2200e3], ['Toyota', 'Fortuner', 2200e3], ['Ford', 'Everest', 2400e3], ['Isuzu', 'mu-X', 2000e3], ['Nissan', 'Terra', 1900e3], ['Mazda', 'CX-5', 2100e3], ['Honda', 'CR-V', 2200e3], ['Subaru', 'Forester', 2000e3], ['Chevrolet', 'Trailblazer', 2000e3]],
  p: [['Toyota', 'Land Cruiser', 5500e3], ['BMW', '320i', 3500e3], ['Mercedes-Benz', 'C200', 3800e3], ['Audi', 'A4', 3300e3], ['Lexus', 'RX 350', 5000e3], ['Porsche', 'Macan', 5800e3], ['Toyota', 'Alphard', 4500e3], ['Ford', 'Mustang', 4000e3], ['Volvo', 'XC60', 3900e3]],
};
const MINOR = ['Illegal parking', 'Speeding', 'Disregarding traffic signs'],
  MAJOR = ['Reckless driving', 'Beating the red light', 'Drunk driving'];
const PLACES = ['EDSA Guadalupe, Makati', 'C5 Libis, Quezon City', 'Ortigas Avenue, Pasig', 'SLEX Alabang, Muntinlupa', 'Roxas Boulevard, Manila', 'Commonwealth Avenue, Quezon City', 'Shaw Boulevard, Mandaluyong', 'Marcos Highway, Marikina', '5th Avenue, BGC, Taguig', 'Macapagal Avenue, Pasay', 'Quezon Avenue, Quezon City', 'Katipunan Avenue, Quezon City', 'Kalayaan Avenue, Makati', 'España Boulevard, Manila', 'Sumulong Highway, Marikina', 'Elliptical Road, Quezon City', 'Bonifacio Drive, Manila', 'McKinley Road, Taguig', 'Taft Avenue, Pasay', 'Mindanao Avenue, Quezon City', 'Meralco Avenue, Pasig', 'Aurora Boulevard, San Juan', 'NAIA Road, Parañaque', 'Dr. A. Santos Avenue, Parañaque'];
const WHAT = ['Rear-ended by another vehicle while stopped at a traffic light.', 'Side-swiped by a motorcycle while changing lanes.', 'Hit a pothole and damaged the front bumper and right tire rim.', 'Vehicle was hit while parked outside the office.', 'Another driver backed into my car in a mall parking lot.', 'Collided with a vehicle that ran a red light at the intersection.', 'Flooded road caused stalling; water damaged the interior.', 'A falling tree branch dented the roof and cracked the windshield.', 'Scraped the side against a concrete barrier during a U-turn.', 'Front-end collision in stop-and-go traffic on the highway.', 'Car was sideswiped on the narrow street and the mirror was broken.', 'A passing truck threw a rock that cracked the windshield.', 'Slid on a wet road and hit the curb, bending the front wheel.', 'Hit by a tricycle that cut across the lane.', 'Door and rear quarter panel damaged by a hit-and-run while parked overnight.'];
const TP = ['Toyota Vios, plate NBC 4821', 'Motorcycle, plate 482 TUV', 'Mitsubishi L300, plate ABX 7730', 'Honda City, plate DAN 2915', 'Jeepney, plate TXR 118', 'Isuzu truck, plate CAZ 5504', 'Suzuki Ertiga, plate NGH 3382', 'Tricycle, no plate visible', 'Hyundai Accent, plate ABT 9021', 'Ford Ranger, plate NFJ 6677'];
const LATE = ['I was admitted to the hospital after the accident.', 'I was out of town and could not report earlier.', 'I was waiting for the police report before filing.', 'I did not know I had to report within 72 hours.', 'The other driver promised to settle privately, then backed out.'];
const DECLINE = ['Vehicle value does not match the documents provided.', 'The vehicle is already insured under another active policy.', 'Primary driver record did not meet underwriting criteria.', 'Documents appear altered.', 'Registration details on the CR do not match the application.'];
const EXC_REJECT = ['Driver record does not match the LTO record and could not be verified.', 'No LTO record could be found for the declared driver.', 'Primary driver license is suspended.'];
const EXC_RESOLVE = ['Driver records confirmed against the LTO printout.', 'Details corrected to match the LTO record.', 'Driver checked with the LTO help desk and confirmed.'];
const NOTES = ['Customer called to ask about the status of the application.', 'Requested a copy of the policy PDF; advised to download it from My applications.', 'Asked about moving to the installment plan; explained the first of 12 installments option.', 'Customer reported a new contact number; verified identity before updating.', 'Asked how long claim processing takes; explained the stage timers.', 'Customer asked to add a second driver to an existing quote; advised to request a new quote.', 'Follow-up call about a rejected document; customer will re-upload the OR.', 'Customer thanked us for the fast approval.', 'Asked which repair shops are accredited; sent the list.', 'Customer disputes the risk loading; explained the major violation rule.', 'Customer asked about coverage differences between comprehensive and third-party.', 'Reminded customer that coverage starts only after payment is confirmed.', 'Customer could not upload a PDF; advised file must be JPG, PNG or PDF under 5 MB.', 'Customer wants to know the status of the settlement offer.', 'Complaint about waiting time on a claim; escalated to the claims officer.', 'Customer asked if a spouse can be added as a named driver.'];
const STAFF = {
  uw: { email: 'uw@demo.ph', name: 'Una Underwriter' },
  c1: { email: 'claims@demo.ph', name: 'Carlo Claims' },
  c2: { email: 'claims2@demo.ph', name: 'Cathy Claims' },
  csr: { email: 'csr@demo.ph', name: 'Sam Service' },
};
const OFFICERS = [STAFF.c1, STAFF.c2];
const SHOPS = seedBase.shops;

/* ---------------- ids ---------------- */
const usedIds = new Set();
const uid = (p) => {
  for (;;) {
    const id = p + '-' + Math.floor(R() * 2176782336).toString(36).toUpperCase().padStart(6, '0');
    if (!usedIds.has(id)) return usedIds.add(id), id;
  }
};

/* ---------------- people (LTO records) ---------------- */
const usedNames = new Set(db0.lto.map((r) => r.n.toLowerCase()));
const usedLic = new Set(db0.lto.map((r) => r.l));
const dstr = (ms) => new Date(ms).toISOString().slice(0, 10);

function genViolations() {
  const k = wpick([[0, 55], [1, 20], [2, 12], [3, 7], [4, 4], [5, 2]]);
  return Array.from({ length: k }, () => {
    const major = chance(0.3);
    return { c: pick(major ? MAJOR : MINOR), sev: major ? 'major' : 'minor', dt: dstr(NOW - rnd(10, 5 * 365) * D) };
  }).sort((a, b) => a.dt.localeCompare(b.dt));
}
function mkPerson(opts = {}) {
  let n;
  do {
    const female = chance(0.48);
    n = `${pick(female ? FEMALE : MALE)} ${pick(SURN)}`;
  } while (usedNames.has(n.toLowerCase()));
  usedNames.add(n.toLowerCase());
  const age = int(21, 64),
    dobMs = NOW - age * 365.25 * D - rnd(0, 360) * D;
  let l;
  do {
    const issued = Math.min(25, Math.max(5, new Date(dobMs).getUTCFullYear() + 18 - 2000 + int(0, 12)));
    l = `N${pad(int(1, 17))}-${pad(issued)}-${pad(int(100000, 999999), 6)}`;
  } while (usedLic.has(l));
  usedLic.add(l);
  let v = genViolations(),
    s = 'Valid';
  if (opts.suspended) {
    s = 'Suspended';
    v.push({ c: pick(MAJOR), sev: 'major', dt: dstr(NOW - rnd(20, 400) * D) });
    v.sort((a, b) => a.dt.localeCompare(b.dt));
  }
  return { l, n, d: dstr(dobMs), s, v };
}

/* ---------------- passwords: same format as hashPw() in js/utils.js ---------------- */
function hashPw(p) {
  const salt = Buffer.from(Array.from({ length: 16 }, () => int(0, 255)));
  return `pbkdf2$150000$${salt.toString('base64')}$${crypto.pbkdf2Sync(p, salt, 150000, 32, 'sha256').toString('base64')}`;
}

/* ---------------- build customers, extra drivers ---------------- */
const N_CUST = 210,
  N_EXTRA = 110;
const customers = [],
  usedEmail = new Set(seedBase.users.map((u) => u.email));
const suspendedCust = new Set([40, 120, 185]);
for (let i = 0; i < N_CUST; i++) {
  const lto = mkPerson({ suspended: suspendedCust.has(i) });
  db0.lto.push(lto);
  const base = lto.n.toLowerCase().replace(/[^a-z ]/g, '').split(' ');
  let email,
    k = 0;
  do {
    email = `${base[0]}.${base.slice(1).join('')}${k ? k : ''}@demo.ph`;
    k++;
  } while (usedEmail.has(email));
  usedEmail.add(email);
  customers.push({ email, name: lto.n, lto, suspended: suspendedCust.has(i), count: 0 });
}
const demoLto = db0.lto.find((r) => r.l === 'N01-23-000001');
const demo = { email: 'customer@demo.ph', name: 'Demo Customer', lto: demoLto, demo: true, count: 0 };
const extras = [];
for (let i = 0; i < N_EXTRA; i++) {
  const p = mkPerson({ suspended: i % 28 === 5 });
  db0.lto.push(p);
  extras.push(p);
}
/* the other five sample LTO people can also appear as additional drivers */
const sampleExtras = db0.lto.filter((r) => SAMPLE_LTO.some((x) => x.l === r.l) && r.l !== 'N01-23-000001' && r.s === 'Valid');
const extraPool = [...extras, ...sampleExtras];

/* ---------------- quote building ---------------- */
function vehicle() {
  const g = wpick([['e', 55], ['s', 35], ['p', 10]]),
    [make, model, price] = pick(MODELS[g]),
    year = int(2016, 2026),
    age = 2026 - year;
  let value = Math.round((price * Math.pow(0.88, age) * rnd(0.9, 1.1)) / 5000) * 5000;
  if (value < 150000) value = 150000 + int(0, 10) * 5000;
  return { make, model, year, value };
}
const typo = (s) => {
  const i = int(1, s.length - 2);
  return s.slice(0, i) + s.slice(i + 1);
};
function wrongDob(d) {
  const [y, m, dd] = d.split('-').map(Number);
  if (dd <= 12 && dd !== m) return `${y}-${pad(dd)}-${pad(m)}`;
  return `${y + (chance(0.5) ? 1 : -1)}-${pad(m)}-${pad(dd)}`;
}
const toDrv = (p) => ({ n: p.n, d: p.d, l: p.l });
function fresh() {
  /* a person with a license the LTO has not seen yet */
  const p = mkPerson();
  usedLic.delete(p.l);
  usedLic.add(p.l);
  return p;
}
function roundQ(q) {
  const r2 = (x) => Math.round(x * 100) / 100;
  q.base = Math.round(q.base);
  q.total = r2(q.total);
  q.monthly = r2(q.monthly);
  q.ds.forEach((d) => {
    d.tr = r2(d.tr);
    d.amt = r2(d.amt);
    d.load = Math.round(d.load * 10000) / 10000;
  });
  return q;
}
/* returns {q0, qFinal, excType}. q0 is what the customer saw, qFinal is what the application holds after any review. */
function makeQuote(cust, o = {}) {
  const veh = vehicle(),
    nd = wpick([[1, 55], [2, 30], [3, 12], [4, 3]]);
  const drivers = [toDrv(cust.lto)];
  let tries = 0;
  while (drivers.length < nd && tries++ < 20) {
    const p = pick(extraPool);
    if (!drivers.some((d) => d.l === p.l) && p.l !== cust.lto.l) drivers.push(toDrv(p));
  }
  const f = { ...veh, city: 'Metro Manila', cover: chance(0.7) ? 'Comprehensive' : 'Third-Party Liability', manual: false, drivers };
  let exc = o.exc || null;
  if (!exc && !o.noAuto && chance(0.08) && drivers.length < 5) {
    const p = fresh(); /* unknown license, "auto-generate a background": the app creates the LTO record itself */
    drivers.push(toDrv(p));
  }
  if (cust.suspended) exc = 'susp';
  if (exc === 'disc') {
    const i = chance(0.6) || drivers.length === 1 ? 0 : int(1, drivers.length - 1);
    if (chance(0.7)) drivers[i].d = wrongDob(drivers[i].d);
    else drivers[i].n = typo(drivers[i].n);
  }
  if (exc === 'nf') {
    const p = fresh();
    drivers.push(toDrv(p));
    f.manual = true; /* "send to manual review" */
    if (drivers.length > 5) drivers.splice(1, 1);
  }
  const q0 = roundQ(clone(calc(clone(f))));
  let qFinal = q0;
  if (o.resolved && exc) {
    let g = clone(q0);
    if (exc === 'disc')
      g.drivers = g.drivers.map((d) => {
        const r = db0.lto.find((x) => x.l === d.l);
        return r ? { ...d, n: r.n, d: r.d } : d;
      });
    qFinal = roundQ(clone(calc({ ...g, manual: false })));
  }
  return { q0, qFinal, exc };
}

/* ---------------- collections ---------------- */
const out = { users: [], lto: [], quotes: [], apps: [], policies: [], payments: [], sessions: [], claims: [], notifs: [], audit: [], notes: [] };
const notif = (to, m, t) => out.notifs.push({ id: uid('N'), to, m, t: iso(t), read: false });
const audit = (u, a, t) => out.audit.push({ id: uid('A'), u, a, t: iso(t) });

/* ---------------- timelines ---------------- */
function schedule(st, o) {
  const lim = NOW - 1 * H;
  for (let n = 0; n < 500; n++) {
    const t = {};
    let S;
    switch (st) {
      case 'Draft':
        t.created = NOW - rnd(0.3, 45) * D;
        t.quote = t.created - rnd(1, 15) * MIN;
        return t;
      case 'New': case 'Exception': S = NOW - rnd(0.3, 110) * H; break;
      case 'On Hold': S = NOW - rnd(2.5, 20) * D; break;
      case 'Resubmitted': S = NOW - rnd(1.5, 12) * D; break;
      case 'Declined': S = rnd(T0, NOW - 3 * D); break;
      case 'Approved': S = NOW - rnd(2, 15) * D; break;
      default: S = rnd(T0, NOW - 1 * D);
    }
    t.submitted = S;
    let q = S;
    if (st === 'On Hold' || st === 'Resubmitted' || o.hold) {
      t.hold = q + rnd(3, 48) * H;
      q = t.hold;
      if (st !== 'On Hold') {
        t.resub = t.hold + rnd(4, 72) * H;
        q = t.resub;
      }
    }
    t.q = q;
    if (['Declined', 'Approved', 'Active'].includes(st)) {
      if (o.exc && o.resolved) {
        t.resolve = q + rnd(2, 30) * H;
        q = t.resolve;
      }
      if (o.rejectEx) t.decided = q + rnd(2, 40) * H;
      else {
        t.accept = q + rnd(1, 20) * H;
        t.decided = t.accept + rnd(0.1, 6) * H;
      }
    }
    if (st === 'Active') {
      t.session = t.decided + Math.pow(R(), 2) * 96 * H + 12 * MIN;
      t.paid = t.session + rnd(1, 4) * MIN;
      if (t.paid > NOW - 6 * H || t.paid < NOW - 364 * D) continue;
    }
    if (st === 'Approved' && o.pendingPay) {
      t.session = t.decided + rnd(1, 48) * H;
      if (t.session > lim) continue;
    }
    t.created = S - rnd(0.5, 40) * H;
    t.quote = t.created - (chance(0.9) ? rnd(1, 15) * MIN : rnd(1, 10) * D);
    if (Math.max(...Object.values(t)) > lim) continue;
    return t;
  }
  throw new Error('could not schedule ' + st);
}

/* ---------------- documents ---------------- */
const fname = (k) => {
  const e = wpick([['jpg', 80], ['png', 10], ['pdf', 10]]);
  return e === 'pdf' ? `scan_${int(1, 99)}.pdf` : `IMG_${int(1000, 9999)}.${e}`;
};
const RETAKE = ['Image looks blurry. Retake the photo', 'Resolution too low (needs at least 800x600)', 'File is damaged or unreadable'];
function makeDocs(app, st, t, o) {
  const list = reqDocs(app.quote),
    keys = list.map((x) => x[0]),
    docs = {};
  const good = (k, checked, at) => {
    docs[k] = { name: fname(k), state: 'Accepted', reason: '' };
    if (checked) Object.assign(docs[k], { checked: true, checkedBy: STAFF.uw.name, checkedAt: iso(at) });
  };
  const span = (a, b) => a + R() * Math.max(0, b - a);
  if (st === 'Draft') {
    const n = int(0, keys.length - 1);
    keys.slice(0, n).forEach((k) => {
      if (chance(0.85)) good(k, false);
      else docs[k] = { name: fname(k), state: 'Retake', reason: pick(RETAKE) };
    });
  } else if (['New', 'Exception'].includes(st)) keys.forEach((k) => good(k, false));
  else if (st === 'On Hold') {
    const bad = pick(keys);
    keys.forEach((k) => {
      if (k === bad) docs[k] = { name: fname(k), state: 'Rejected', reason: o.holdReason };
      else good(k, chance(0.5), span(t.submitted, t.hold));
    });
    o.holdKey = bad;
  } else if (st === 'Resubmitted') {
    const bad = pick(keys);
    keys.forEach((k) => good(k, k !== bad && chance(0.5), span(t.submitted, t.hold)));
    o.holdKey = bad;
  } else if (st === 'Declined' && o.rejectEx) keys.forEach((k) => good(k, false));
  else keys.forEach((k) => good(k, true, span(t.q, t.accept || t.decided)));
  if (o.hold && ['Approved', 'Active', 'Declined'].includes(st)) o.holdKey = pick(keys);
  return docs;
}

/* ---------------- applications ---------------- */
const policyByApp = new Map();
function buildApp(cust, st) {
  const o = { hold: false, exc: null, resolved: false, rejectEx: false, pendingPay: false };
  if (cust.suspended) {
    o.exc = 'susp';
    if (st === 'Declined') o.rejectEx = true;
  } else if (st === 'Exception') o.exc = chance(0.55) ? 'disc' : 'nf';
  else if (st === 'Declined' && chance(0.4)) {
    o.rejectEx = true;
    o.exc = chance(0.55) ? 'disc' : 'nf';
  } else if ((st === 'Active' || st === 'Approved') && chance(0.04)) {
    o.exc = chance(0.5) ? 'disc' : 'nf';
    o.resolved = true;
  }
  if (st === 'On Hold' || st === 'Resubmitted') o.hold = true;
  if ((st === 'Active' || st === 'Approved') && !o.exc && chance(0.12)) o.hold = true;
  if (st === 'Approved') o.pendingPay = chance(0.35);
  o.holdReason = pick(REASONS);
  const t = schedule(st, o);
  const { q0, qFinal, exc } = makeQuote(cust, { exc: o.exc, resolved: o.resolved, noAuto: false });
  if (!exc && !q0.ok) throw new Error('unexpected unverified quote for ' + cust.email);
  const qid = uid('Q');
  q0.qid = qid;
  qFinal.qid = qid;
  out.quotes.push({ id: qid, owner: cust.email, date: iso(t.quote), q: q0 });
  notif(cust.email, 'Your quote is ready.', t.quote);

  const id = uid('FL');
  const app = { id, owner: cust.email, quote: clone(qFinal), status: st, docs: {}, docv: 2, created: iso(t.created), resub: false, notes: '' };
  audit(cust.email, 'Started application ' + id, t.created);
  app.docs = makeDocs(app, st, t, o);
  if (st !== 'Draft') {
    app.submitted = iso(t.submitted);
    app.q = iso(t.q);
    audit(cust.email, 'Submitted ' + id, t.submitted);
    notif(cust.email, `Application ${id} received.`, t.submitted);
  }
  if (t.hold) {
    const reason = o.holdReason,
      k = o.holdKey || Object.keys(app.docs)[0];
    audit(STAFF.uw.email, `Rejected ${k} on ${id}: ${reason}`, t.hold);
    notif(cust.email, `A document on ${id} was rejected: ${reason}. Re-upload only that file.`, t.hold);
    if (t.resub) {
      app.resub = true;
      audit(cust.email, 'Submitted ' + id, t.resub);
      notif(cust.email, `Application ${id} received.`, t.resub);
    }
  }
  if (t.resolve) {
    const how = pick(EXC_RESOLVE);
    app.remarks = how;
    if (exc === 'disc') {
      audit(STAFF.uw.email, `Corrected driver records ${id}: ${how}`, t.resolve);
      notif(cust.email, `Driver details on ${id} were corrected to match the LTO record.`, t.resolve);
    } else audit(STAFF.uw.email, 'Resolved exception ' + id, t.resolve);
  }
  if (t.accept) audit(STAFF.uw.email, `Accepted ${Object.keys(app.docs).length} documents on ${id}`, t.accept);
  if (st === 'Declined') {
    app.decided = iso(t.decided);
    if (o.rejectEx) {
      const r = pick(EXC_REJECT);
      app.remarks = r;
      app.notes = r;
      audit(STAFF.uw.email, `Rejected driver records ${id}: ${r}`, t.decided);
      notif(cust.email, `Application ${id} was declined: ${r}`, t.decided);
    } else {
      app.notes = pick(DECLINE);
      audit(STAFF.uw.email, 'Declined ' + id, t.decided);
      notif(cust.email, `Application ${id}: Declined. Reason: ${app.notes}`, t.decided);
    }
  }
  if (st === 'Approved' || st === 'Active') {
    app.decided = iso(t.decided);
    audit(STAFF.uw.email, 'Approved ' + id, t.decided);
    notif(cust.email, `Application ${id}: Approved. Pay to activate your policy.`, t.decided);
    const pol = { no: uid('POL'), app: id, owner: cust.email, status: 'Pending', total: app.quote.total, vehicle: app.quote.make + ' ' + app.quote.model, cover: app.quote.cover };
    policyByApp.set(id, { pol, t });
    out.policies.push(pol);
    const method = wpick([['GCash', 40], ['Maya', 20], ['Credit or debit card', 20], ['Online bank transfer', 20]]),
      plan = chance(0.7) ? 1 : 12;
    if (st === 'Approved' && t.session) {
      const s = { sid: uid('PS'), app: id, policy: pol.no, method, plan, amount: pol.total / plan, status: 'Pending', created: iso(t.session) };
      out.sessions.push(s);
      audit(cust.email, 'Started payment ' + s.sid, t.session);
    }
    if (st === 'Active') {
      const startMs = t.paid,
        e = new Date(startMs);
      e.setUTCFullYear(e.getUTCFullYear() + 1);
      pol.status = 'Active';
      pol.start = iso(startMs);
      pol.end = e.toISOString();
      app.status = 'Active';
      app.activated = iso(startMs);
      const amount = Math.round((pol.total / plan) * 100) / 100;
      const pay = { id: uid('PAY'), policy: pol.no, amount, method, date: iso(startMs) };
      out.payments.push(pay);
      out.sessions.push({ sid: uid('PS'), app: id, policy: pol.no, method, plan, amount, status: 'Paid', created: iso(t.session), payId: pay.id, paid: pay.date });
      const sid = out.sessions[out.sessions.length - 1].sid;
      audit(cust.email, 'Started payment ' + sid, t.session);
      audit(cust.email, 'Payment confirmed ' + pol.no, startMs);
      notif(cust.email, `Payment confirmed. Policy ${pol.no} is active.`, startMs);
      if (plan === 12) {
        for (let m = 1; m <= 11; m++) {
          const d = new Date(startMs);
          d.setUTCMonth(d.getUTCMonth() + m);
          if (d.getTime() > NOW - 2 * H) break;
          out.payments.push({ id: uid('PAY'), policy: pol.no, amount, method, date: d.toISOString() });
        }
      }
    }
  }
  out.apps.push(app);
  return app;
}

/* ---------------- allocate 600 applications to customers ---------------- */
const PLAN = { Active: 505, Approved: 14, Declined: 30, New: 14, Exception: 12, 'On Hold': 11, Resubmitted: 6, Draft: 8 };
const demoPlan = ['Active', 'Active', 'Active', 'Approved', 'Declined', 'Draft'];
demoPlan.forEach((s) => PLAN[s]--);
const slots = [];
for (const [s, n] of Object.entries(PLAN)) for (let i = 0; i < n; i++) slots.push(s);
shuffle(slots);
const take = (pred) => {
  const i = slots.findIndex(pred);
  return i < 0 ? null : slots.splice(i, 1)[0];
};
const assignments = [];
demoPlan.forEach((s) => assignments.push([demo, s]));
for (const c of customers.filter((c) => c.suspended)) {
  assignments.push([c, take((s) => s === 'Exception') || 'Declined']);
  assignments.push([c, take((s) => s === 'Declined') || 'Declined']);
}
const cap = 7;
for (const c of customers) {
  if (c.suspended) continue;
  const s = slots.pop();
  if (s) assignments.push([c, s]);
}
const cnt = new Map();
assignments.forEach(([c]) => cnt.set(c, (cnt.get(c) || 0) + 1));
const eligible = customers.filter((c) => !c.suspended);
while (slots.length) {
  const w = eligible.map((c) => Math.max(0.15, 3.4 - (cnt.get(c) || 0)) * ((cnt.get(c) || 0) < cap ? 1 : 0));
  let x = R() * w.reduce((a, b) => a + b, 0),
    i = 0;
  while ((x -= w[i]) > 0) i++;
  const c = eligible[Math.min(i, eligible.length - 1)];
  cnt.set(c, (cnt.get(c) || 0) + 1);
  assignments.push([c, slots.pop()]);
}
shuffle(assignments);
assignments.forEach(([c, s]) => buildApp(c, s));

/* quotes that never became an application */
for (let i = 0; i < 140; i++) {
  const c = pick(customers.filter((x) => !x.suspended)),
    t = rnd(T0, NOW - 2 * H),
    { q0 } = makeQuote(c, { noAuto: false });
  const qid = uid('Q');
  q0.qid = qid;
  out.quotes.push({ id: qid, owner: c.email, date: iso(t), q: q0 });
  notif(c.email, 'Your quote is ready.', t);
}

/* ---------------- claims ---------------- */
const active = out.policies.filter((p) => p.status === 'Active');
const perPol = new Map();
function buildClaim() {
  const pol = pick(active),
    startMs = Date.parse(pol.start);
  if ((perPol.get(pol.no) || 0) >= 3 || NOW - startMs < 4 * D) return false;
  const closed = chance(0.68),
    s = closed ? 6 : wpick([[0, 20], [1, 22], [2, 20], [3, 16], [4, 12], [5, 10]]);
  const durs = [rnd(1, 30), rnd(4, 60), rnd(12, 96), rnd(8, 72), rnd(2, 96), rnd(6, 120)].map((h) => h * H);
  const span = durs.slice(0, s).reduce((a, b) => a + b, 0);
  const dh = wpick([[() => rnd(0.5, 23), 72], [() => rnd(24, 47), 18], [() => rnd(49, 71), 7], [() => rnd(73, 200), 3]])();
  let F;
  if (closed) {
    const lo = startMs + dh * H + 0.5 * D,
      hi = NOW - span - 2 * H;
    if (lo >= hi) return false;
    F = rnd(lo, hi);
  } else {
    const over = chance(0.12),
      age = (s === 0 ? (over ? rnd(25, 120) : rnd(0.2, 22)) : over ? rnd(75, 260) : rnd(0.5, 70)) * H;
    F = NOW - age - span;
    if (F - dh * H < startMs + 2 * H) return false;
  }
  const inc = F - dh * H;
  if (inc < startMs + 2 * H) return false;
  const owner = pol.owner,
    off = pick(OFFICERS),
    veh = out.apps.find((a) => a.id === pol.app).quote;
  const dmg = Math.min(veh.value * 0.6, Math.round(Math.exp(rnd(Math.log(4000), Math.log(250000))) / 100) * 100);
  const est0 = chance(0.08) ? 0 : dmg;
  const c = {
    id: uid('CL'),
    policy: pol.no,
    owner,
    inc: manilaLocal(inc),
    loc: pick(PLACES),
    desc: pick(WHAT),
    tp: chance(0.4) ? pick(TP) : '',
    late: '',
    flag: '',
    stage: s,
    hist: [iso(F)],
    t: iso(F),
    officer: off.name,
    est: est0,
    inspect: pol.cover === 'Comprehensive' && est0 > 10000,
    method: 'Direct payment to repair shop',
  };
  if (dh > 72) {
    c.late = pick(LATE);
    c.flag = 'Filed late: reason required';
  } else if (dh > 48) c.flag = 'Filed after 48 hours';
  let tm = F;
  for (let i = 1; i <= s; i++) {
    tm += durs[i - 1];
    c.hist[i] = iso(tm);
    if (i === 2) c.shop = pick(SHOPS);
    if (i === 3) {
      c.est = Math.max(3000, Math.round((dmg * rnd(0.8, 1.25)) / 100) * 100);
      c.method = chance(0.8) ? 'Direct payment to repair shop' : 'Cash settlement';
      c.settle = c.est;
    }
  }
  c.t = c.hist[s];
  perPol.set(pol.no, (perPol.get(pol.no) || 0) + 1);
  audit(owner, 'Filed claim ' + c.id, F);
  notif(owner, `Claim ${c.id} filed and assigned to ${off.name}.`, F);
  for (let i = 1; i <= s; i++) {
    audit(i === 5 ? owner : off.email, `Claim ${c.id} to ${STAGES[i]}`, Date.parse(c.hist[i]));
    notif(owner, `Claim ${c.id} is now: ${STAGES[i]}.`, Date.parse(c.hist[i]));
  }
  out.claims.push(c);
  return true;
}
let guard = 0;
while (out.claims.length < 520 && guard++ < 50000) buildClaim();
if (out.claims.length < 520) throw new Error('could not build enough claims');

/* ---------------- staff notes ---------------- */
const firstQuote = new Map();
out.quotes.forEach((q) => {
  const t = Date.parse(q.date);
  if (!firstQuote.has(q.owner) || t < firstQuote.get(q.owner)) firstQuote.set(q.owner, t);
});
const noteOwners = [...customers, demo];
for (let i = 0; i < 520; i++) {
  const c = pick(noteOwners),
    lo = (firstQuote.get(c.email) || T0) + 1 * D;
  out.notes.push({ id: uid('NT'), owner: c.email, by: chance(0.9) ? STAFF.csr.name : 'Ada Admin', text: pick(NOTES), t: iso(rnd(Math.min(lo, NOW - 3 * D), NOW - 1 * H)) });
}

/* ---------------- users and licenses ---------------- */
console.error('hashing 210 passwords (PBKDF2, 150,000 rounds each)...');
out.users = customers.map((c) => ({ email: c.email, name: c.name, role: 'Customer', pw: hashPw('demo1234') }));
out.lto = db0.lto.filter((r) => !SAMPLE_LTO.some((x) => x.l === r.l)); /* the 6 sample records already exist in every FastLane install */

/* read flags and ordering */
const byT = (k) => (a, b) => (a[k] < b[k] ? 1 : a[k] > b[k] ? -1 : 0);
out.notifs.forEach((n) => (n.read = NOW - Date.parse(n.t) > 3 * D ? true : chance(0.5)));
out.notifs.sort(byT('t'));
out.audit.sort(byT('t'));
out.notes.sort(byT('t'));
out.quotes.sort((a, b) => a.date.localeCompare(b.date));
out.apps.sort((a, b) => a.created.localeCompare(b.created));
out.sessions.sort((a, b) => a.created.localeCompare(b.created));
out.payments.sort((a, b) => a.date.localeCompare(b.date));
out.claims.sort((a, b) => a.hist[0].localeCompare(b.hist[0]));

const file = { fastlaneSeed: 1, generated: iso(NOW), note: 'Fictitious data. Passwords for all seeded customers: demo1234', ...out };
const target = path.join(__dirname, 'fastlane-seed.json');
fs.writeFileSync(target, JSON.stringify(file));
const counts = Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v.length]));
console.log(JSON.stringify(counts, null, 1));
console.log('wrote', target, (fs.statSync(target).size / 1e6).toFixed(2) + ' MB');
