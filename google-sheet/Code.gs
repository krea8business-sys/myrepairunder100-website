/**
 * MyRepairUnder100: saves website bookings in this Google Sheet and runs the admin panel.
 * Setup steps are in SETUP.txt. Never write your password in this file.
 * Use the "MyRepairUnder100" menu in the Sheet to set it.
 */
const TZ = 'Asia/Kolkata';
const SEED = {"jobs": [["split-ac-jet-service", "Split AC jet service", "AC", 449], ["split-ac-foam-jet-service", "Split AC foam jet service", "AC", 549], ["window-ac-jet-service", "Window AC jet service", "AC", 349], ["window-ac-foam-jet-service", "Window AC foam jet service", "AC", 449], ["ac-not-cooling", "AC not cooling", "AC", 149], ["ac-gas-refill", "AC gas check and refill", "AC", 149], ["ac-water-leakage", "Water dripping from AC", "AC", 149], ["ac-not-starting", "AC not switching on", "AC", 149], ["split-ac-installation", "Split AC installation", "AC", 1499], ["split-ac-uninstallation", "Split AC uninstallation", "AC", 749], ["window-ac-installation", "Window AC installation", "AC", 599], ["window-ac-uninstallation", "Window AC uninstallation", "AC", 299], ["fridge-not-cooling", "Fridge not cooling", "Fridge", 149], ["fridge-ice-build-up", "Too much ice in the freezer", "Fridge", 149], ["fridge-water-leakage", "Water leaking from fridge", "Fridge", 149], ["fridge-noise", "Fridge making noise", "Fridge", 149], ["fridge-not-starting", "Fridge not starting", "Fridge", 149], ["washing-machine-not-spinning", "Washing machine not spinning", "Washing machine", 149], ["washing-machine-not-draining", "Washing machine not draining", "Washing machine", 149], ["washing-machine-leakage", "Washing machine leaking", "Washing machine", 149], ["washing-machine-not-starting", "Washing machine not starting", "Washing machine", 149], ["washing-machine-noise", "Loud noise or shaking", "Washing machine", 149], ["microwave-not-heating", "Microwave not heating", "Microwave", 149], ["microwave-sparking", "Sparks inside the microwave", "Microwave", 149], ["microwave-plate-not-turning", "Plate not turning", "Microwave", 149], ["microwave-buttons", "Buttons or display not working", "Microwave", 149], ["microwave-not-starting", "Microwave not switching on", "Microwave", 149]], "set": {"phone1": "9211010110", "phone2": "7827201114", "whatsapp": "9211010110", "notice": "", "noticeOn": "No", "urgentOn": "Yes", "open": "Yes", "weeklyOff": "", "closedDays": "", "areas": "Burari\nSant Nagar, Burari\nElsewhere in Delhi NCR"}};

function onOpen() {
  SpreadsheetApp.getUi().createMenu('MyRepairUnder100')
    .addItem('1. Set up this sheet', 'setup')
    .addItem('2. Set admin password', 'setPassword')
    .addItem('Turn email alerts on or off', 'toggleEmail')
    .addToUi();
}
function setup() {
  Object.keys(HEAD).forEach(tab_);
  if (tab_('Prices').getLastRow() < 2) DB.put('Prices', prices_(DB));
  if (tab_('Settings').getLastRow() < 2) { const S = settings_(DB); DB.put('Settings', Object.keys(S).map(k => [k, S[k]])); }
  PropertiesService.getScriptProperties().setProperty('email', Session.getEffectiveUser().getEmail());
  SpreadsheetApp.getUi().alert('The sheet is ready. New booking alerts will go to your email.');
}
function setPassword() {
  const ui = SpreadsheetApp.getUi(), r = ui.prompt('Admin password', 'Choose a password with at least 10 characters:', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  if (r.getResponseText().length < 10) { ui.alert('Too short. Use at least 10 characters.'); return; }
  savePassword_(r.getResponseText());
  ui.alert('Password saved. Everyone must log in again.');
}
function toggleEmail() {
  const P = PropertiesService.getScriptProperties(), ui = SpreadsheetApp.getUi();
  if (P.getProperty('email')) { P.deleteProperty('email'); ui.alert('Email alerts are off.'); }
  else { P.setProperty('email', Session.getEffectiveUser().getEmail()); ui.alert('Email alerts are on.'); }
}

function doGet() { return out_({ ok: true, service: 'MyRepairUnder100' }); }
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '', C = CacheService.getScriptCache();
    if (raw.length > 60000) return out_(bad_('Too much data.'));
    const q = JSON.parse(raw), a = q.action;
    if (a === 'config') {
      let c = C.get('config');
      if (!c) { c = JSON.stringify(config_(DB)); C.put('config', c, 60); }
      return ContentService.createTextOutput(c).setMimeType(ContentService.MimeType.JSON);
    }
    if (a === 'coupon') return out_(over_(C, 'coupon', 60, 60) ? bad_('Please try again in a minute.') : coupon_(DB, q.code, num_(q.total), txt_(q.phone, 10)));
    if (a === 'login') return out_(login_(q.password));
    const admin = session_(q.token);
    if (a === 'book' && !q.token) {
      if (over_(C, 'all', 60, 600) || over_(C, 'p' + txt_(q.phone, 10), 8, 3600)) return out_(bad_('Too many bookings just now. Please call us.'));
      const r = locked_(() => book_(DB, q, false));
      if (r.row) { mail_(r.row); delete r.row; }
      return out_(r);
    }
    if (!admin) return out_(bad_('login'));
    if (a === 'logout') { C.remove('s_' + q.token); return out_({ ok: true }); }
    if (a === 'password') {
      if (!same_(q.old)) return out_(bad_('The current password is wrong.'));
      if (String(q.next || '').length < 10) return out_(bad_('Use at least 10 characters.'));
      savePassword_(String(q.next).slice(0, 200)); return out_(login_(q.next));
    }
    if (a === 'all') return out_(office_(DB, q));
    const r = locked_(() => (a === 'book' ? book_(DB, q, true) : office_(DB, q)));
    C.remove('config');
    return out_(r);
  } catch (err) {
    console.error(err);
    return out_(bad_('Something went wrong. Please try again.'));
  }
}
function locked_(f) { const l = LockService.getScriptLock(); l.waitLock(20000); try { const r = f(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); } }
function mail_(r) {
  try {
    const to = PropertiesService.getScriptProperties().getProperty('email');
    if (to) MailApp.sendEmail(to, (r[3] === ASAP ? 'URGENT booking ' : 'New booking ') + r[1], [r[10], 'Starts at Rs ' + r[11] + (r[17] ? ', coupon ' + r[17] + ' Rs ' + r[18] + ' off' : ''), '', 'Visit: ' + r[3] + (r[4] ? ', ' + r[4] : ''), 'Name: ' + r[5], 'Mobile: ' + r[6], 'Area: ' + r[7], 'Address: ' + r[8], r[9] ? 'Map: https://www.google.com/maps?q=' + r[9] : '', r[12] ? 'Notes: ' + r[12] : ''].join('\n'));
  } catch (err) { console.error(err); } // the booking is already saved
}
// ---------- login ----------
function savePassword_(p) { const salt = Utilities.getUuid(); PropertiesService.getScriptProperties().setProperties({ salt: salt, hash: hash_(p, salt), epoch: Utilities.getUuid() }); }
function same_(p) {
  const P = PropertiesService.getScriptProperties(), C = CacheService.getScriptCache();
  if (Number(C.get('bad') || 0) >= 8) return false;
  if (hash_(String(p || '').slice(0, 200), P.getProperty('salt')) === P.getProperty('hash')) { C.remove('bad'); return true; }
  C.put('bad', String(Number(C.get('bad') || 0) + 1), 900); return false;
}
function login_(p) {
  const P = PropertiesService.getScriptProperties(), C = CacheService.getScriptCache();
  if (!P.getProperty('hash')) return bad_('No password is set yet. Set it from the MyRepairUnder100 menu in your Google Sheet.');
  if (Number(C.get('bad') || 0) >= 8) return bad_('Too many wrong passwords. Try again in 15 minutes.');
  if (!same_(p)) return bad_('Wrong password.');
  const token = Utilities.getUuid() + Utilities.getUuid();
  C.put('s_' + token, P.getProperty('epoch'), 21600); // six hours
  return { ok: true, token: token };
}
function session_(t) {
  if (!/^[0-9a-f-]{72}$/.test(String(t || ''))) return false;
  const v = CacheService.getScriptCache().get('s_' + t);
  return !!v && v === PropertiesService.getScriptProperties().getProperty('epoch');
}
function hash_(p, salt) {
  let h = salt + p;
  for (let i = 0; i < 500; i++) h = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + h, Utilities.Charset.UTF_8));
  return h;
}
function over_(C, k, max, secs) { const n = Number(C.get('n_' + k) || 0) + 1; C.put('n_' + k, String(n), secs); return n > max; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
// ---------- sheet storage ----------
function tab_(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), H = HEAD[name];
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name); sh.setFrozenRows(1);
    if (name === 'Bookings') sh.getRange(2, 3, sh.getMaxRows() - 1, 1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).build());
  }
  if (sh.getRange(1, H.length).getDisplayValue() !== H[H.length - 1]) sh.getRange(1, 1, 1, H.length).setValues([H]).setFontWeight('bold').setBackground('#fff0e7');
  return sh;
}
function write_(sh, r, rows) {
  if (!rows.length) return;
  const g = sh.getRange(r, 1, rows.length, rows[0].length);
  g.setNumberFormats(rows.map(x => x.map(v => (typeof v === 'number' ? '0' : '@'))));
  // text that starts like a formula is stored as plain text
  g.setValues(rows.map(x => x.map(v => (typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? "'" + v : v))));
}
const DB = {
  rows: n => { const sh = tab_(n), l = sh.getLastRow(); return l < 2 ? [] : sh.getRange(2, 1, l - 1, HEAD[n].length).getDisplayValues(); },
  add: (n, row) => { const sh = tab_(n); write_(sh, sh.getLastRow() + 1, [row]); },
  set: (n, i, row) => write_(tab_(n), i + 2, [row]),
  put: (n, rows) => { const sh = tab_(n), l = sh.getLastRow(); write_(sh, 2, rows); if (l > rows.length + 1) sh.getRange(rows.length + 2, 1, l - rows.length - 1, HEAD[n].length).clearContent(); },
  now: () => Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm'),
  today: () => Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd')
};

// ---------- shared rules: prices, coupons, bookings ----------
const ASAP = 'As soon as possible';
const STATUSES = ['New', 'Confirmed', 'On the way', 'Completed', 'Cancelled'];
const HEAD = {
  Bookings: ['Received', 'Ref', 'Status', 'Visit day', 'Time', 'Name', 'Mobile', 'Area', 'Address', 'Location', 'Jobs', 'Starts at', 'Customer notes', 'Technician', 'Final amount', 'Office notes', 'Updated', 'Coupon', 'Discount'],
  Prices: ['Service id', 'Service', 'Appliance', 'Starting price', 'Show on website'],
  Coupons: ['Code', 'Type', 'Value', 'Maximum discount', 'Minimum total', 'Last date', 'Use limit', 'Once per customer', 'Active'],
  Technicians: ['Name', 'Mobile', 'Repairs', 'Area', 'Active'],
  Settings: ['Setting', 'Value']
};
const txt_ = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
const num_ = v => Number(String(v == null ? '' : v).replace(/[^\d.]/g, '')) || 0;
const yes_ = v => (v === true || v === 'Yes' ? 'Yes' : 'No');
const bad_ = (error, code) => ({ ok: false, error: error, code: code || '' });

function prices_(db) { // the sheet's prices over the website's own list, so a new service is never missing
  const M = {}; db.rows('Prices').forEach(r => { M[r[0]] = r; });
  return SEED.jobs.map(j => { const r = M[j[0]]; return [j[0], j[1], j[2], r && /\d/.test(r[3]) ? num_(r[3]) : j[3], r ? (r[4] === 'No' ? 'No' : 'Yes') : 'Yes']; });
}
function settings_(db) {
  const S = Object.assign({}, SEED.set); db.rows('Settings').forEach(r => { if (r[0] in S) S[r[0]] = r[1]; });
  return S;
}
function config_(db) {
  const P = {}; prices_(db).forEach(r => { P[r[0]] = [r[3], r[4] === 'Yes' ? 1 : 0]; });
  return { ok: true, prices: P, set: settings_(db) };
}
const uses_ = (B, code) => B.filter(b => b[17] === code && b[2] !== 'Cancelled');
function coupon_(db, code, total, phone) {
  code = txt_(code, 20).toUpperCase();
  const c = code && db.rows('Coupons').find(r => r[0] === code);
  if (!c || c[8] !== 'Yes') return bad_('This coupon code is not valid.', 'coupon');
  if (c[5] && c[5] < db.today()) return bad_('This coupon has expired.', 'coupon');
  if (total < num_(c[4])) return bad_('This coupon needs a total of ₹' + num_(c[4]) + ' or more.', 'coupon');
  const U = uses_(db.rows('Bookings'), code);
  if (num_(c[6]) && U.length >= num_(c[6])) return bad_('This coupon has been fully used.', 'coupon');
  if (c[7] === 'Yes' && phone && U.some(b => b[6] === phone)) return bad_('This mobile number has already used this coupon.', 'coupon');
  let off = c[1] === 'Percent' ? Math.floor(total * num_(c[2]) / 100) : num_(c[2]);
  if (num_(c[3])) off = Math.min(off, num_(c[3]));
  return { ok: true, code: code, off: Math.min(off, total) };
}
function closed_(S, d) { return S.closedDays.split(',').indexOf(d) >= 0 || (S.weeklyOff !== '' && String(new Date(d + 'T12:00:00Z').getUTCDay()) === S.weeklyOff); }

function book_(db, q, admin) {
  if (q.website) return bad_('Not accepted.'); // hidden field that only bots fill in
  const ref = txt_(q.ref, 12), phone = txt_(q.phone, 10), name = txt_(q.name, 80), addr = txt_(q.addr, 400), day = txt_(q.day, 40), S = settings_(db);
  if (!/^MR[A-Z0-9]{6}$/.test(ref) || !/^[6-9]\d{9}$/.test(phone) || !name || !addr || !day || !Array.isArray(q.jobs) || !q.jobs.length || q.jobs.length > 30) return bad_('Some details are missing.');
  const B = db.rows('Bookings'), old = B.find(b => b[1] === ref);
  if (old) return old[6] === phone ? { ok: true, ref: ref } : bad_('Please try again.', 'ref'); // same booking sent twice is saved once
  if (!admin) {
    if (S.open !== 'Yes') return bad_('Online booking is paused. Please call us.');
    const d = day === ASAP ? db.today() : txt_(q.date, 10);
    if (day === ASAP && S.urgentOn !== 'Yes') return bad_('Urgent visits are not available now. Please choose a day.');
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || d < db.today() || closed_(S, d)) return bad_('We are not available on that day. Please choose another day.');
  }
  const P = {}; prices_(db).forEach(r => { P[r[0]] = r; });
  let total = 0; const L = [];
  for (const j of q.jobs) {
    const r = P[j && j.id], n = Math.floor(Number(j && j.n));
    if (!r || !(n > 0 && n < 10)) return bad_('Some details are missing.');
    if (r[4] !== 'Yes' && !admin) return bad_(r[1] + ' is not available now. Please remove it.', 'price');
    const t = txt_(j.t, 30);
    total += r[3] * n; L.push(n + ' x ' + r[1] + ' (' + (t.slice(-r[2].length) === r[2] ? t : r[2] + (t ? ', ' + t : '')) + ')');
  }
  if (!admin && Number(q.total) !== total) return bad_('Prices have changed. Please check the new total and confirm again.', 'price');
  let code = '', off = 0;
  if (q.coupon) { const c = coupon_(db, q.coupon, total, phone); if (!c.ok) return c; code = c.code; off = c.off; }
  const loc = /^-?\d{1,2}\.\d{1,6},-?\d{1,3}\.\d{1,6}$/.test(txt_(q.loc, 40)) ? txt_(q.loc, 40) : '';
  const row = [db.now(), ref, admin ? 'Confirmed' : 'New', day, txt_(q.slot, 20), name, phone, txt_(q.area, 80), addr, loc, L.join('\n'), total, txt_(q.note, 300), '', '', '', '', code, off || ''];
  db.add('Bookings', row);
  return { ok: true, ref: ref, row: row };
}

function office_(db, q) { // everything here needs a login
  if (q.action === 'all') {
    const B = db.rows('Bookings').filter(r => r[1]), C = db.rows('Coupons').filter(r => r[0]);
    return { ok: true, rows: B.slice(-1000).reverse(), more: B.length > 1000, prices: prices_(db), coupons: C.map(c => c.concat(uses_(B, c[0]).length)), techs: db.rows('Technicians').filter(r => r[0]), set: settings_(db) };
  }
  if (q.action === 'update') {
    const B = db.rows('Bookings'), i = B.findIndex(b => b[1] === q.ref), amt = txt_(q.amount, 9);
    if (i < 0) return bad_('This booking is no longer in the sheet.');
    if (STATUSES.indexOf(q.status) < 0) return bad_('Choose a status.');
    if (amt && !/^\d{1,7}$/.test(amt)) return bad_('Enter the amount in whole rupees.');
    const r = B[i]; r[2] = q.status; r[13] = txt_(q.tech, 80); r[14] = amt ? Number(amt) : ''; r[15] = txt_(q.office, 500); r[16] = db.now();
    r[11] = num_(r[11]); r[18] = r[18] === '' ? '' : num_(r[18]);
    db.set('Bookings', i, r); return { ok: true, row: r.map(String) };
  }
  if (q.action === 'savePrices') {
    const I = {}; (q.data || []).forEach(x => { I[x.id] = x; });
    const out = prices_(db).map(r => { const x = I[r[0]]; return x ? [r[0], r[1], r[2], /^\d{1,6}$/.test(String(x.price)) ? Number(x.price) : -1, yes_(x.on)] : r; });
    if (out.some(r => r[3] < 0)) return bad_('Enter every price in whole rupees.');
    db.put('Prices', out); return { ok: true };
  }
  if (q.action === 'saveCoupon') {
    const x = q.data || {}, code = txt_(x.code, 20).toUpperCase(), type = x.type === 'Percent' ? 'Percent' : 'Rupees', v = num_(x.value);
    if (!/^[A-Z0-9]{3,20}$/.test(code)) return bad_('Use 3 to 20 letters and numbers in the code, with no spaces.');
    if (!(v > 0) || (type === 'Percent' && v > 100)) return bad_(type === 'Percent' ? 'Enter a percent from 1 to 100.' : 'Enter the discount in rupees.');
    if (x.last && !/^\d{4}-\d\d-\d\d$/.test(x.last)) return bad_('Choose a valid last date.');
    const R = db.rows('Coupons'), i = R.findIndex(r => r[0] === code), row = [code, type, v, num_(x.max) || '', num_(x.min) || '', txt_(x.last, 10), num_(x.limit) || '', yes_(x.once), yes_(x.on)];
    if (i >= 0 && q.isNew) return bad_('This code already exists.');
    if (i < 0) R.push(row); else R[i] = row;
    db.put('Coupons', R); return { ok: true };
  }
  if (q.action === 'deleteCoupon') { db.put('Coupons', db.rows('Coupons').filter(r => r[0] !== q.code)); return { ok: true }; }
  if (q.action === 'saveTechs') {
    const R = (q.data || []).slice(0, 200).map(x => [txt_(x.name, 80), txt_(x.phone, 14).replace(/\D/g, '').slice(-10), txt_(x.skills, 120), txt_(x.area, 80), yes_(x.on)]);
    if (R.some(r => !r[0] || !/^[6-9]\d{9}$/.test(r[1]))) return bad_('Every technician needs a name and a 10-digit mobile number.');
    db.put('Technicians', R); return { ok: true };
  }
  if (q.action === 'saveSettings') {
    const x = q.data || {}, S = settings_(db);
    for (const k of ['phone1', 'phone2', 'whatsapp']) { const p = txt_(x[k], 16).replace(/\D/g, '').slice(-10); if (!/^[6-9]\d{9}$/.test(p)) return bad_('Enter 10-digit mobile numbers.'); S[k] = p; }
    S.notice = txt_(x.notice, 160); for (const k of ['noticeOn', 'urgentOn', 'open']) S[k] = yes_(x[k]);
    S.weeklyOff = /^[0-6]$/.test(x.weeklyOff) ? x.weeklyOff : '';
    S.closedDays = txt_(x.closedDays, 600).split(',').filter(d => /^\d{4}-\d\d-\d\d$/.test(d)).sort().join(',');
    S.areas = txt_(x.areas, 1500).split('\n').map(a => a.trim().slice(0, 60)).filter(Boolean).join('\n');
    if (!S.areas) return bad_('Keep at least one area.');
    db.put('Settings', Object.keys(S).map(k => [k, S[k]])); return { ok: true };
  }
  return bad_('Unknown request.');
}
