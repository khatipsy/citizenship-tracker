// Page logic for the tracker. All data lives in this browser's localStorage under one key.
// The counting rules are in calc.js (window.CitizenshipCalc).
(function () {
  const { compute, absentDays, toN, isDate, NEEDED } = window.CitizenshipCalc;
  const KEY = 'citizenship-tracker:v1';
  // Which figure leads the page: the date (default) or the days left.
  // Each person's choice is remembered; ?hero=days or ?hero=date in the address overrides it.
  const VIEW_KEY = KEY + ':view';
  let HERO = 'date';
  try { HERO = localStorage.getItem(VIEW_KEY) === 'days' ? 'days' : 'date'; } catch (_) {}
  const urlHero = new URLSearchParams(location.search).get('hero');
  if (urlHero === 'days' || urlHero === 'date') HERO = urlHero;
  document.documentElement.dataset.hero = HERO;
  const DAY = 86400000;

  // ---------- Storage ----------
  let state = { settings: null, trips: [] };
  let canStore = true;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const s = JSON.parse(raw);
        state.settings = s.settings && isDate(s.settings.prDate) ? s.settings : null;
        state.trips = Array.isArray(s.trips) ? s.trips.filter(t => t && isDate(t.depart)) : [];
      }
      localStorage.setItem(KEY + ':test', '1'); localStorage.removeItem(KEY + ':test');
    } catch (_) { canStore = false; }
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ version: 1, ...state })); }
    catch (_) { canStore = false; $('storageNote').hidden = false; }
  }
  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

  // ---------- Helpers ----------
  const $ = id => document.getElementById(id);
  const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const dateParts = s => { const d = new Date(toN(s) * DAY); return { day: d.getUTCDate(), month: d.toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'long' }), monthShort: d.toLocaleDateString('en-GB', { timeZone: 'UTC', month: 'short' }), year: d.getUTCFullYear() }; };
  const fmtLong = s => { const p = dateParts(s); return p.day + ' ' + p.month + ' ' + p.year; };
  const fmtShort = s => { const p = dateParts(s); return p.day + ' ' + p.monthShort + ' ' + p.year; };
  const nf = n => Math.floor(n).toLocaleString('en-CA');
  const plural = (n, one, many) => nf(n) + ' ' + (Math.floor(n) === 1 ? one : many);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function toast(msg) { document.querySelectorAll('.toast').forEach(t => t.remove()); const t = el('div', 'toast', msg); t.setAttribute('role', 'status'); document.body.appendChild(t); setTimeout(() => t.remove(), 3000); }
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = el('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Lead ----------
  function setHeadline(main, italic) {
    const h = $('headline'); h.textContent = main ? main + ' ' : '';
    if (italic) h.appendChild(el('em', null, italic));
  }

  function render() {
    const s = state.settings;
    $('awayNote').hidden = !state.trips.some(t => !t.ret);
    renderStatus();
    if (!s) {
      $('viewSwitch').hidden = true;
      setHeadline('When can you', 'apply?');
      $('subText').textContent = 'Start with the date you became a permanent resident.';
      ['sTot', 'sPrd', 'sTr', 'sAbs'].forEach(id => $(id).textContent = '—');
      $('bTr').style.width = '0'; $('bPr').style.width = '0'; $('lTot').textContent = '0';
      $('preNote').hidden = true;
      renderLog(); return;
    }
    const r = compute(s, state.trips, todayStr()), n = r.now;
    $('viewSwitch').hidden = !(r.daysLeft > 0);
    if (r.daysLeft === 0) {
      setHeadline('You can apply', 'today.');
      $('subText').textContent = 'You meet the physical presence requirement for Canadian citizenship. Confirm with IRCC’s calculator before you submit.';
    } else if (r.daysLeft != null) {
      const p = dateParts(r.eligibleStr);
      if (HERO === 'days') {
        setHeadline(nf(r.daysLeft), r.daysLeft === 1 ? 'day' : 'days');
        $('subText').textContent = 'until you can apply for Canadian citizenship, on '; $('subText').append(el('span', 'nowrap', fmtLong(r.eligibleStr)), '.');
      } else {
        setHeadline(p.day + ' ' + p.month, String(p.year));
        $('subText').textContent = 'is the earliest you can apply for Canadian citizenship, '; $('subText').append(el('span', 'nowrap', 'in ' + plural(r.daysLeft, 'day', 'days') + '.'));
      }
    } else {
      setHeadline('', 'Not yet in reach.');
      $('subText').textContent = 'Review your status dates and trips.';
    }
    const pT = Math.min(100, n.trCredit / NEEDED * 100), pP = Math.min(100 - pT, n.prDays / NEEDED * 100);
    $('bTr').style.width = pT + '%'; $('bPr').style.width = pP + '%';
    $('track').setAttribute('aria-label', nf(n.total) + ' of 1,095 days counted');
    $('lTot').textContent = nf(Math.min(n.total, 99999));
    $('sTot').textContent = nf(n.total);
    $('sPrd').textContent = nf(n.prDays);
    $('sTr').textContent = r.hasTR ? nf(n.trCredit) : '0';
    $('sTrSub').textContent = r.hasTR ? nf(n.trDays) + ' days at half, up to 365' : 'none entered';
    $('sAbs').textContent = nf(n.absentIn);
    $('preNote').hidden = !r.hasTR || state.trips.some(t => t.depart < s.prDate);
    renderLog();
  }

  // ---------- Light / dark switch ----------
  const THEME_KEY = 'citizenship-tracker:theme'; // must match the script in index.html
  function syncTheme() {
    const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    document.querySelectorAll('#themeSwitch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.themeChoice === t)));
    const m = document.getElementById('themeColor'); if (m) m.setAttribute('content', t === 'dark' ? '#1E1416' : '#F3EDE3');
  }
  document.querySelectorAll('#themeSwitch button').forEach(b => b.onclick = () => {
    document.documentElement.setAttribute('data-theme', b.dataset.themeChoice);
    try { localStorage.setItem(THEME_KEY, b.dataset.themeChoice); } catch (_) {}
    syncTheme();
  });
  syncTheme();

  // ---------- Feedback ----------
  // Paste the public link to the feedback form here. The section stays hidden while this is empty.
  const FEEDBACK_URL = '';
  if (/^https:\/\//.test(FEEDBACK_URL)) { $('feedbackLink').href = FEEDBACK_URL; $('feedbackSec').hidden = false; }

  // ---------- Date / days switch ----------
  function syncSwitch() {
    document.documentElement.dataset.hero = HERO;
    document.querySelectorAll('#viewSwitch button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === HERO)));
  }
  document.querySelectorAll('#viewSwitch button').forEach(b => b.onclick = () => {
    if (HERO === b.dataset.view) return;
    HERO = b.dataset.view;
    try { localStorage.setItem(VIEW_KEY, HERO); } catch (_) {}
    if (urlHero) history.replaceState(null, '', location.pathname);
    syncSwitch(); render();
  });
  syncSwitch();

  // ---------- Status ----------
  let editingStatus = false;
  function renderStatus() {
    const s = state.settings, showForm = !s || editingStatus;
    $('setForm').hidden = !showForm;
    $('statusSummary').hidden = showForm;
    $('editStatus').hidden = showForm;
    $('cancelStatus').hidden = !s;
    if (s) {
      const p = $('statusSummary'); p.textContent = 'Permanent resident since ' + fmtLong(s.prDate) + '. ';
      p.appendChild(el('em', null, s.trStart ? 'In Canada with temporary status from ' + fmtLong(s.trStart) + '.' : 'No time in Canada before PR.'));
    }
  }
  function fillSettings() {
    const s = state.settings || {};
    $('sPr').value = s.prDate || ''; $('sStart').value = s.trStart || '';
    $('sHasTr').checked = !!s.trStart; $('trField').hidden = !s.trStart; $('sErr').hidden = true;
  }
  $('editStatus').onclick = () => { editingStatus = true; fillSettings(); renderStatus(); $('sPr').focus(); };
  $('cancelStatus').onclick = () => { editingStatus = false; fillSettings(); renderStatus(); };
  $('sHasTr').onchange = () => { $('trField').hidden = !$('sHasTr').checked; };
  $('setForm').addEventListener('submit', e => {
    e.preventDefault(); const err = $('sErr'); err.hidden = true;
    const prDate = $('sPr').value, hasTr = $('sHasTr').checked, trStart = $('sStart').value;
    const fail = m => { err.textContent = m; err.hidden = false; };
    if (!isDate(prDate)) return fail('Enter the date you became a permanent resident.');
    if (prDate > todayStr()) return fail('The PR date cannot be in the future.');
    if (hasTr && !isDate(trStart)) return fail('Enter your first day in Canada with temporary status, or untick the box.');
    if (hasTr && trStart >= prDate) return fail('That date must come before your PR date.');
    state.settings = hasTr ? { prDate, trStart } : { prDate };
    editingStatus = false; save(); render(); toast('Dates saved');
  });

  // ---------- Travel log ----------
  let editingId = null, confirmId = null;

  function renderLog() {
    const log = $('log'); log.textContent = '';
    if (!state.trips.length) { log.appendChild(el('li', 'empty', 'No trips yet. Add each time you left Canada, or import a spreadsheet below.')); return; }
    const prDate = state.settings && state.settings.prDate;
    const sorted = [...state.trips].sort((a, b) => b.depart.localeCompare(a.depart));
    for (const t of sorted) {
      const row = el('li', 'trip');
      const when = el('div', 'when');
      when.append(el('div', null, fmtShort(t.depart).toUpperCase()), el('div', null, '→ ' + (t.ret ? fmtShort(t.ret).toUpperCase() : 'STILL AWAY')));

      const mid = el('div');
      const w = el('div', 'where');
      if (t.destination) w.textContent = t.destination; else w.appendChild(el('span', 'missing', 'Destination not entered'));
      const metaBits = [];
      if (prDate) metaBits.push(t.depart >= prDate ? 'As PR' : 'Before PR');
      if (t.reason) metaBits.push(t.reason);
      const fl = [t.flightOut, t.flightBack].filter(Boolean).join(' / ');
      if (fl) metaBits.push(fl);
      mid.append(w, el('div', 'meta label', metaBits.join(' · ')));
      if (t.notes) mid.appendChild(el('div', 'tnotes', t.notes));

      const away = el('div', 'away');
      const days = t.ret ? absentDays(t) : null;
      away.append(el('span', 'num', days == null ? '…' : nf(days)), el('span', 'label', days === 1 ? 'day away' : 'days away'));

      const acts = el('div', 'acts');
      const e = el('button', 'text-btn', 'Edit'); e.type = 'button'; e.onclick = () => openForm(t);
      const x = el('button', 'text-btn danger', 'Delete'); x.type = 'button'; x.onclick = () => { confirmId = t.id; renderLog(); };
      acts.append(e, x);

      row.append(when, mid, away, acts);
      if (confirmId === t.id) {
        const c = el('div', 'confirm'); c.appendChild(el('span', null, 'Delete this trip?'));
        const y = el('button', 'text-btn danger', 'Delete'); y.type = 'button'; y.onclick = () => { state.trips = state.trips.filter(z => z.id !== t.id); confirmId = null; save(); render(); toast('Trip deleted'); };
        const no = el('button', 'text-btn', 'Keep'); no.type = 'button'; no.onclick = () => { confirmId = null; renderLog(); };
        c.append(y, no); row.appendChild(c);
      }
      log.appendChild(row);
    }
  }

  function openForm(t) {
    editingId = t ? t.id : null; $('tripForm').hidden = false; $('fErr').hidden = true;
    $('fDepart').value = t?.depart || ''; $('fReturn').value = t?.ret || ''; $('fDest').value = t?.destination || '';
    $('fFlightOut').value = t?.flightOut || ''; $('fFlightBack').value = t?.flightBack || ''; $('fReason').value = t?.reason || ''; $('fNotes').value = t?.notes || '';
    $('saveBtn').textContent = t ? 'Save changes' : 'Save trip';
    $('tripForm').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); $('fDepart').focus({ preventScroll: true });
  }
  const closeForm = () => { $('tripForm').hidden = true; editingId = null; };
  $('addBtn').onclick = () => openForm(null);
  $('cancelBtn').onclick = closeForm;
  $('tripForm').addEventListener('submit', e => {
    e.preventDefault(); const err = $('fErr');
    const t = { depart: $('fDepart').value, ret: $('fReturn').value, destination: $('fDest').value.trim(), flightOut: $('fFlightOut').value.trim().toUpperCase(), flightBack: $('fFlightBack').value.trim().toUpperCase(), reason: $('fReason').value, notes: $('fNotes').value.trim() };
    const fail = m => { err.textContent = m; err.hidden = false; };
    if (!isDate(t.depart)) return fail('Enter the date you left Canada.');
    if (t.ret && t.ret < t.depart) return fail('The return date is before the departure date.');
    if (t.depart > todayStr()) return fail('Log a trip once you have left. Future trips are not counted.');
    const wasEditing = !!editingId;
    if (wasEditing) { t.id = editingId; state.trips = state.trips.map(z => z.id === editingId ? t : z); }
    else { t.id = newId(); state.trips.push(t); }
    closeForm(); save(); render(); toast(wasEditing ? 'Trip updated' : 'Trip saved');
  });

  // ---------- Export ----------
  const CSV_HEAD = ['Departure date', 'Return date', 'Days outside Canada', 'Destination', 'Reason', 'Outbound flight', 'Return flight', 'Status at departure', 'Notes'];
  function csvCell(v) { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  const toCsv = rows => '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  $('exportCsv').onclick = () => {
    if (!state.trips.length) return toast('No trips to download yet');
    const pr = state.settings && state.settings.prDate;
    const rows = [CSV_HEAD];
    [...state.trips].sort((a, b) => a.depart.localeCompare(b.depart)).forEach(t => rows.push([t.depart, t.ret || '', t.ret ? absentDays(t) : '', t.destination, t.reason, t.flightOut, t.flightBack, pr ? (t.depart >= pr ? 'Permanent resident' : 'Temporary resident') : '', t.notes]));
    download('citizenship-travel-history-' + todayStr() + '.csv', toCsv(rows), 'text/csv;charset=utf-8');
  };
  $('exportJson').onclick = () => {
    download('citizenship-tracker-backup-' + todayStr() + '.json', JSON.stringify({ app: 'citizenship-tracker', version: 1, exported: todayStr(), ...state }, null, 2), 'application/json');
  };
  $('templateBtn').onclick = () => {
    download('citizenship-trips-template.csv', toCsv([['Departure date', 'Return date', 'Destination', 'Reason', 'Outbound flight', 'Return flight', 'Notes'], ['2024-07-14', '2024-07-28', 'Lisbon, Portugal', 'Vacation', '', '', 'Example row, replace or delete']]), 'text/csv;charset=utf-8');
  };

  // ---------- Import ----------
  function parseCsv(text) {
    const rows = []; let row = [], cell = '', q = false;
    text = text.replace(/^﻿/, '');
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(r => r.some(v => v.trim()));
  }
  const COLS = {
    depart: ['departure date', 'departure', 'depart', 'left canada', 'date left', 'from'],
    ret: ['return date', 'return', 'returned', 'returned to canada', 'date returned', 'to'],
    destination: ['destination', 'place', 'country', 'location'],
    reason: ['reason', 'purpose'],
    flightOut: ['outbound flight', 'flight out'],
    flightBack: ['return flight', 'flight back'],
    notes: ['notes', 'note', 'comments'],
  };
  function tripsFromCsv(text) {
    const rows = parseCsv(text); if (rows.length < 2) return { trips: [], skipped: 0 };
    const head = rows[0].map(h => h.trim().toLowerCase().replace(/^'/, ''));
    const idx = {}; for (const k in COLS) idx[k] = head.findIndex(h => COLS[k].includes(h));
    if (idx.depart < 0) throw new Error('No “Departure date” column found');
    const trips = []; let skipped = 0;
    for (const r of rows.slice(1)) {
      const get = k => idx[k] >= 0 ? (r[idx[k]] || '').trim().replace(/^'/, '') : '';
      const t = { depart: get('depart'), ret: get('ret'), destination: get('destination'), reason: get('reason'), flightOut: get('flightOut'), flightBack: get('flightBack'), notes: get('notes') };
      if (!isDate(t.depart) || (t.ret && (!isDate(t.ret) || t.ret < t.depart))) { skipped++; continue; }
      trips.push(t);
    }
    return { trips, skipped };
  }
  function addTrips(list) {
    const seen = new Set(state.trips.map(t => t.depart + '|' + (t.ret || '')));
    let added = 0;
    for (const t of list) { const k = t.depart + '|' + (t.ret || ''); if (seen.has(k)) continue; seen.add(k); state.trips.push({ ...t, id: newId() }); added++; }
    return added;
  }
  $('importBtn').onclick = () => { $('fileIn').value = ''; $('fileIn').click(); };
  $('fileIn').onchange = async () => {
    const f = $('fileIn').files[0]; if (!f) return;
    try {
      const text = await f.text();
      if (/\.json$/i.test(f.name) || text.trim().startsWith('{')) {
        const b = JSON.parse(text);
        if (!b || !Array.isArray(b.trips)) throw new Error('This is not a tracker backup file');
        const trips = b.trips.filter(t => t && isDate(t.depart)).map(t => ({ depart: t.depart, ret: isDate(t.ret) ? t.ret : '', destination: t.destination || '', reason: t.reason || '', flightOut: t.flightOut || '', flightBack: t.flightBack || '', notes: t.notes || '' }));
        if (b.settings && isDate(b.settings.prDate)) state.settings = isDate(b.settings.trStart) ? { prDate: b.settings.prDate, trStart: b.settings.trStart } : { prDate: b.settings.prDate };
        const added = addTrips(trips);
        editingStatus = false; save(); fillSettings(); render(); toast('Backup restored, ' + plural(added, 'trip', 'trips') + ' added');
      } else {
        const { trips, skipped } = tripsFromCsv(text);
        const added = addTrips(trips);
        save(); render();
        toast(plural(added, 'trip', 'trips') + ' imported' + (skipped ? ', ' + plural(skipped, 'row', 'rows') + ' skipped (use YYYY-MM-DD)' : ''));
      }
    } catch (x) { toast('Could not import: ' + (x.message || 'unreadable file')); }
  };

  // ---------- Delete all ----------
  $('clearBtn').onclick = () => { $('clearConfirm').hidden = false; $('clearBtn').hidden = true; };
  $('clearNo').onclick = () => { $('clearConfirm').hidden = true; $('clearBtn').hidden = false; };
  $('clearYes').onclick = () => {
    state = { settings: null, trips: [] };
    try { localStorage.removeItem(KEY); localStorage.removeItem(VIEW_KEY); } catch (_) {}
    HERO = 'date'; syncSwitch();
    $('clearConfirm').hidden = true; $('clearBtn').hidden = false; editingStatus = false; fillSettings(); render(); toast('All data deleted');
  };

  // ---------- Start ----------
  load();
  $('storageNote').hidden = canStore;
  fillSettings(); render();
})();
