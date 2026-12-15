/* Policy document as a downloadable PDF (FR-032): policy schedule, declaration, premium summary, terms and conditions.
   Uses the jsPDF library loaded in index.html. Only standard PDF fonts, so amounts are written as "PHP". */

const php = (n) => 'PHP ' + Math.round(n).toLocaleString('en-PH');

/* Each term is [heading, text] */
const POLICY_TERMS = [
  [
    'Commencement of cover',
    'Cover starts only after payment is confirmed. No cover is extended before then.',
  ],
  [
    'Insured drivers',
    'Only the drivers named in this policy are covered. A named excluded driver has no cover while driving the vehicle.',
  ],
  [
    'Notice of loss',
    'A claim must be reported (First Notice of Loss) within 48 hours of the incident. Claims filed after 72 hours without a documented reason may be reduced or rejected.',
  ],
  [
    'Inspection',
    'Comprehensive claims above PHP 10,000 require an inspection by an accredited assessor.',
  ],
  [
    'Settlement',
    'Settlement is paid directly to the accredited repair shop. Cash settlement is available only if the damage cannot be repaired by an accredited shop.',
  ],
  [
    'Cancellation and refund',
    'Cancellation within 15 days of the start date is refunded in full less a processing fee. Later cancellations follow the short-rate schedule.',
  ],
  [
    'Renewal',
    'Renewal reminders are sent 60 and 30 days before expiry. A policy not renewed by its expiry date lapses and needs a new application.',
  ],
  [
    'Prototype notice',
    'This is a prototype document created with fictitious data. It has no legal or commercial value.',
  ],
];

const PDF = {
  navy: [20, 33, 61],
  gold: [200, 146, 58],
  mist: [238, 241, 246],
  ink: [26, 34, 54],
  gray: [110, 120, 140],
  rule: [201, 209, 220],
  silver: [201, 209, 220],
  ok: [31, 122, 77],
  warn: [154, 103, 0],
  white: [255, 255, 255],
};
const dmy = (s) =>
  new Date(s).toLocaleDateString('en-PH', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

/* The logo is read once and kept as a data URL, because jsPDF cannot draw an image from a file name */
let logoCache;
async function policyLogo() {
  if (logoCache !== undefined) return logoCache;
  try {
    const blob = await (await fetch('img/logo.png')).blob();
    const url = await new Promise((ok, no) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.onerror = no;
      r.readAsDataURL(blob);
    });
    const size = await new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok([i.naturalWidth, i.naturalHeight]);
      i.onerror = no;
      i.src = url;
    });
    logoCache = { url, w: size[0], h: size[1] };
  } catch {
    logoCache = null; /* no logo: the header still works with text only */
  }
  return logoCache;
}

async function downloadPolicy(appId) {
  const a = db.apps.find((x) => x.id === appId),
    p = db.policies.find((x) => x.app === appId);
  if (!a || !p) return toast('No policy found for this application.');
  if (!window.jspdf)
    return toast('The PDF library could not load. Check your internet connection.');
  const logo = await policyLogo();
  const doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }),
    q = a.quote,
    owner = db.users.find((u) => u.email === a.owner),
    pay = db.payments.find((x) => x.policy === p.no),
    active = p.status === 'Active';
  const W = 210,
    M = 15,
    R = W - M;
  let y = 0;

  const clean = (t) => String(t ?? '').replace(/[^\x20-\x7E]/g, ' ');
  const fit = (t, w) => doc.splitTextToSize(clean(t), w)[0] || '';
  const ink = (c) => doc.setTextColor(...c);
  const fill = (c) => doc.setFillColor(...c);
  const stroke = (c) => doc.setDrawColor(...c);
  const font = (style, size) => {
    doc.setFont('helvetica', style);
    doc.setFontSize(size);
  };

  /* ---- page furniture ---- */
  const firstHeader = () => {
    fill(PDF.navy);
    doc.rect(0, 0, W, 36, 'F');
    fill(PDF.gold);
    doc.rect(0, 36, W, 1.4, 'F');
    let tx = M;
    if (logo) {
      const h = 21,
        w = (h * logo.w) / logo.h;
      doc.addImage(logo.url, 'PNG', M, 7.5, w, h);
      tx = M + w + 6;
    }
    ink(PDF.white);
    font('bold', 19);
    doc.text('Confidently Fast', tx, 18);
    font('italic', 9);
    ink(PDF.silver);
    doc.text('Go further. Drive confidently.', tx, 25);
    font('bold', 9.5);
    ink(PDF.white);
    doc.text('MOTOR VEHICLE INSURANCE POLICY', R, 16, { align: 'right' });
    font('normal', 8.5);
    ink(PDF.silver);
    doc.text('Policy schedule and certificate of insurance', R, 22, { align: 'right' });
    y = 46;
  };
  const slimHeader = () => {
    fill(PDF.navy);
    doc.rect(0, 0, W, 12, 'F');
    fill(PDF.gold);
    doc.rect(0, 12, W, 0.8, 'F');
    ink(PDF.white);
    font('bold', 9);
    doc.text('Confidently Fast', M, 7.8);
    font('normal', 8.5);
    ink(PDF.silver);
    doc.text(`Policy ${p.no}`, R, 7.8, { align: 'right' });
    y = 24;
  };
  const room = (h) => {
    if (y + h > 272) {
      doc.addPage();
      slimHeader();
    }
  };
  const section = (title) => {
    room(18);
    y += 7;
    fill(PDF.gold);
    doc.rect(M, y - 4.2, 1.6, 5.6, 'F');
    ink(PDF.navy);
    font('bold', 10.5);
    doc.text(title.toUpperCase(), M + 4.5, y, { charSpace: 0.3 });
    y += 4;
  };
  const label = (t, x, yy) => {
    ink(PDF.gray);
    font('normal', 7);
    doc.text(t.toUpperCase(), x, yy, { charSpace: 0.2 });
  };

  /* ---- title row and status ---- */
  firstHeader();
  ink(PDF.navy);
  font('bold', 14);
  doc.text('POLICY SCHEDULE', M, y + 5);
  const st = active ? 'ACTIVE' : 'PENDING PAYMENT';
  font('bold', 8.5);
  const sw = doc.getTextWidth(st) + 10;
  fill(active ? PDF.ok : PDF.warn);
  doc.roundedRect(R - sw, y - 0.5, sw, 8, 2, 2, 'F');
  ink(PDF.white);
  doc.text(st, R - sw / 2, y + 4.8, { align: 'center' });
  y += 11;

  /* ---- summary box ---- */
  const period = p.start ? `${dmy(p.start)} to ${dmy(p.end)}` : 'Starts when payment is confirmed';
  const summary = [
    ['Policy number', p.no, 'Policyholder', owner ? owner.name : a.owner],
    ['Period of insurance', period, 'Date issued', a.decided ? dmy(a.decided) : dmy(now())],
    ['Type of cover', q.cover, 'Total annual premium', php(p.total)],
  ];
  fill(PDF.mist);
  doc.roundedRect(M, y, W - 2 * M, 38, 2, 2, 'F');
  fill(PDF.gold);
  doc.rect(M, y, 1.2, 38, 'F');
  summary.forEach((r, i) => {
    const ry = y + 8 + i * 11.5;
    label(r[0], M + 6, ry);
    label(r[2], M + 100, ry);
    ink(PDF.ink);
    font('bold', 10);
    doc.text(fit(r[1], 88), M + 6, ry + 5);
    doc.text(fit(r[3], 76), M + 100, ry + 5);
  });
  y += 38;

  if (!active) {
    y += 5;
    fill([253, 246, 227]);
    doc.roundedRect(M, y, W - 2 * M, 10, 2, 2, 'F');
    ink(PDF.warn);
    font('bold', 8.5);
    doc.text(
      'This policy is not yet in force. Cover starts only after payment is confirmed.',
      M + 5,
      y + 6.4,
    );
    y += 10;
  }

  /* ---- insured vehicle ---- */
  section('Insured vehicle');
  const veh = [
    ['Make and model', `${q.make} ${q.model}`, 'Year model', q.year],
    ['Declared value', php(q.value), 'Vehicle Insurance Group', q.vig],
  ];
  veh.forEach((r) => {
    y += 4;
    label(r[0], M + 2, y);
    label(r[2], M + 100, y);
    ink(PDF.ink);
    font('bold', 10);
    doc.text(fit(r[1], 90), M + 2, y + 5);
    doc.text(fit(r[3], 76), M + 100, y + 5);
    y += 8;
    stroke(PDF.rule);
    doc.setLineWidth(0.2);
    doc.line(M, y + 1.2, R, y + 1.2);
  });

  /* ---- insured drivers table ---- */
  section('Insured drivers');
  y += 2;
  const cols = [
    ['No.', 10, 'left'],
    ['Driver', 66, 'left'],
    ['License no.', 34, 'left'],
    ['LTO status', 24, 'left'],
    ['Loading', 18, 'right'],
    ['Annual premium', 28, 'right'],
  ];
  const cellX = (i) => M + cols.slice(0, i).reduce((s, c) => s + c[1], 0);
  const cell = (i, t, yy) => {
    const c = cols[i],
      x = cellX(i);
    if (c[2] === 'right') doc.text(fit(t, c[1] - 4), x + c[1] - 2, yy, { align: 'right' });
    else doc.text(fit(t, c[1] - 4), x + 2, yy);
  };
  fill(PDF.navy);
  doc.rect(M, y, W - 2 * M, 7.5, 'F');
  ink(PDF.white);
  font('bold', 8);
  cols.forEach((c, i) => cell(i, c[0], y + 5));
  y += 7.5;
  q.ds.forEach((d, i) => {
    room(9);
    if (i % 2 === 0) {
      fill(PDF.mist);
      doc.rect(M, y, W - 2 * M, 8, 'F');
    }
    ink(PDF.ink);
    font('normal', 9);
    cell(0, String(i + 1), y + 5.4);
    cell(1, d.n + (i === 0 ? ' (primary)' : ''), y + 5.4);
    cell(2, d.l, y + 5.4);
    cell(3, d.excl ? 'Excluded' : d.st, y + 5.4);
    cell(4, d.excl ? '-' : Math.round(d.load * 100) + '%', y + 5.4);
    cell(5, d.excl ? 'PHP 0' : php(d.amt), y + 5.4);
    y += 8;
  });
  stroke(PDF.rule);
  doc.line(M, y, R, y);
  if (q.ds.some((d) => d.excl)) {
    y += 4.5;
    ink(PDF.gray);
    font('italic', 8);
    doc.text('Excluded drivers have no cover while driving the insured vehicle.', M + 2, y);
  }

  /* ---- premium summary ---- */
  section('Premium summary');
  const live = q.ds.filter((d) => !d.excl),
    base = live.reduce((s, d) => s + d.tr, 0),
    load = live.reduce((s, d) => s + (d.amt - d.tr), 0);
  const line = (l, v, bold) => {
    room(8);
    y += 6.5;
    ink(PDF.ink);
    font(bold ? 'bold' : 'normal', bold ? 11 : 9.5);
    doc.text(l, M + 2, y);
    doc.text(v, R - 2, y, { align: 'right' });
  };
  line(`Base premium (${q.vig} group, ${q.cover})`, php(base));
  line('Risk loadings', php(load));
  y += 3;
  fill(PDF.mist);
  doc.rect(M, y, W - 2 * M, 9, 'F');
  fill(PDF.navy);
  doc.rect(M, y, 1.2, 9, 'F');
  y -= 0.5;
  line('TOTAL ANNUAL PREMIUM', php(p.total), true);
  y += 3.5;
  room(10);
  ink(PDF.gray);
  font('normal', 8.5);
  if (pay) {
    const part = pay.amount < p.total * 0.99;
    y += 4;
    doc.text(
      `Payment received: ${php(pay.amount)}${part ? ' (first of 12 monthly installments)' : ''} by ${pay.method} on ${dmy(pay.date)}. Receipt ${pay.id}.`,
      M + 2,
      y,
    );
  } else {
    y += 4;
    doc.text('No payment received yet. Monthly equivalent: ' + php(p.total / 12) + '.', M + 2, y);
  }
  y += 2;

  /* ---- terms ---- */
  if (y > 190) {
    doc.addPage();
    slimHeader();
  }
  section('Terms and conditions');
  POLICY_TERMS.forEach(([h, t], i) => {
    const lines = doc.splitTextToSize(clean(t), W - 2 * M - 8);
    room(8 + lines.length * 4.2);
    y += 6;
    ink(PDF.navy);
    font('bold', 9);
    doc.text(`${i + 1}.`, M + 2, y);
    doc.text(h, M + 8, y);
    ink(PDF.ink);
    font('normal', 8.8);
    lines.forEach((l) => {
      y += 4.4;
      doc.text(l, M + 8, y);
    });
  });

  /* ---- issuer block ---- */
  room(46);
  y += 14;
  stroke(PDF.ink);
  doc.setLineWidth(0.3);
  doc.line(M + 2, y + 12, M + 72, y + 12);
  ink(PDF.ink);
  font('bold', 9);
  doc.text('Authorized signatory', M + 2, y + 17);
  font('normal', 8.5);
  ink(PDF.gray);
  doc.text('Underwriting Department, Confidently Fast', M + 2, y + 22);
  const cx = R - 22,
    cy = y + 10;
  stroke(PDF.gold);
  doc.setLineWidth(0.8);
  doc.circle(cx, cy, 13, 'S');
  doc.setLineWidth(0.25);
  doc.circle(cx, cy, 11.2, 'S');
  ink(PDF.gold);
  font('bold', 6.5);
  doc.text('CONFIDENTLY', cx, cy - 1.5, { align: 'center' });
  doc.text('FAST', cx, cy + 1.8, { align: 'center' });
  font('normal', 6);
  doc.text('E-ISSUED', cx, cy + 5.4, { align: 'center' });
  y += 28;
  ink(PDF.gray);
  font('italic', 8);
  doc.text(
    `Computer-generated document, valid without a handwritten signature. Reference ${p.no}, generated ${when(now())}.`,
    M + 2,
    y,
  );

  /* ---- watermark and footer on every page ---- */
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    if (!active) {
      const ang = (35 * Math.PI) / 180;
      doc.saveGraphicsState();
      doc.setGState(new doc.GState({ opacity: 0.07 }));
      ink(PDF.navy);
      font('bold', 64);
      const tw = doc.getTextWidth('NOT IN FORCE');
      doc.text(
        'NOT IN FORCE',
        W / 2 - (tw / 2) * Math.cos(ang),
        150 + (tw / 2) * Math.sin(ang),
        { angle: 35 },
      );
      doc.restoreGraphicsState();
    }
    stroke(PDF.rule);
    doc.setLineWidth(0.2);
    doc.line(M, 283, R, 283);
    ink(PDF.gray);
    font('normal', 7.5);
    doc.text(
      'Confidently Fast | GMR Corporation | 910 Antonio Arnaiz Avenue, Makati City, Metro Manila',
      M,
      287.5,
    );
    doc.text(`Policy ${p.no}  |  Page ${i} of ${pages}`, R, 287.5, { align: 'right' });
    font('italic', 7);
    doc.text(
      'Prototype document created with fictitious data. It has no legal or commercial value.',
      W / 2,
      292,
      { align: 'center' },
    );
  }
  doc.save(`${p.no}.pdf`);
}
