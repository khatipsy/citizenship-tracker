// Page logic for the tracker. All data lives in this browser's localStorage under one key.
// The counting rules are in calc.js (window.CitizenshipCalc).
(function () {
  const { compute, absentDays, toN, toS, isDate, NEEDED } = window.CitizenshipCalc;
  const KEY = 'citizenship-tracker:v1';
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
  const fmtDate = s => new Date(toN(s) * DAY).toLocaleDateString('en-CA', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric' });
  const fmtShort = s => new Date(toN(s) * DAY).toLocaleDateString('en-CA', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' });
  const nf = n => Math.floor(n).toLocaleString('en-CA');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  function toast(msg) { const t = el('div', 'toast', msg); t.setAttribute('role', 'status'); document.body.appendChild(t); setTimeout(() => t.remove(), 2800); }
  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = el('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ---------- Rendering ----------
  let editingId = null, confirmId = null;

  function render() {
    const s = state.settings;
    $('awayNote').hidden = !state.trips.some(t => !t.ret);
    if (!s) {
      $('daysLeft').textContent = '—'; $('eligLine').textContent = 'Add your permanent residence date below to start.';
      ['sTot', 'sTr', 'sAbs'].forEach(id => $(id).textContent = '—');
      $('preNote').hidden = true; $('settingsBox').open = true;
      renderLog(); return;
    }
    const r = compute(s, state.trips, todayStr()), n = r.now;
    const hero = $('hero');
    if (r.daysLeft === 0) {
      hero.classList.add('done'); $('daysLeft').textContent = '0'; $('unit').textContent = 'days to go';
      $('eligLine').textContent = ''; $('eligLine').append(el('strong', null, 'You meet the physical presence requirement today.'), ' Check with IRCC’s calculator before you sign.');
    } else if (r.daysLeft != null) {
      hero.classList.remove('done'); $('daysLeft').textContent = r.daysLeft.toLocaleString('en-CA'); $('unit').textContent = r.daysLeft === 1 ? 'day to go' : 'days to go';
      $('eligLine').textContent = 'Earliest date to sign your application: '; $('eligLine').append(el('strong', null, fmtDate(r.eligibleStr)));
    } else {
      $('daysLeft').textContent = '—'; $('eligLine').textContent = 'Check your status dates below.';
    }
    const pT = Math.min(100, n.trCredit / NEEDED * 100), pP = Math.min(100 - pT, n.prDays / NEEDED * 100);
    $('bTr').style.width = pT + '%'; $('bPr').style.width = pP + '%';
    $('barWrap').setAttribute('aria-label', nf(n.total) + ' of 1,095 days counted');
    $('lTr').textContent = nf(n.trCredit); $('lPr').textContent = nf(n.prDays); $('lTot').textContent = nf(n.total);
    $('sTot').textContent = nf(n.total); $('sTr').textContent = r.hasTR ? nf(n.trCredit) : '0';
    $('sTrSub').textContent = r.hasTR ? nf(n.trDays) + ' days in Canada × ½, max 365' : 'no time before PR entered';
    $('sAbs').textContent = nf(n.absentIn);
    $('preNote').hidden = !r.hasTR || state.trips.some(t => t.depart < s.prDate);
    renderLog();
  }

  function renderLog() {
    const log = $('log'); log.textContent = '';
    if (!state.trips.length) { log.appendChild(el('div', 'empty', 'No trips logged yet. Use “Add trip” for each time you left Canada, or import them from a spreadsheet below.')); return; }
    const prDate = state.settings && state.settings.prDate;
    const sorted = [...state.trips].sort((a, b) => b.depart.localeCompare(a.depart));
    for (const t of sorted) {
      const row = el('div', 'trip');
      const d = el('div', 'dates');
      d.append(el('div', null, '↗ ' + fmtShort(t.depart)), el('div', null, '↘ ' + (t.ret ? fmtShort(t.ret) : 'not back yet')));
      const mid = el('div', 'mid');
      const w = el('div', 'where');
      if (t.destination) w.textContent = t.destination; else w.appendChild(el('span', 'missing', 'Destination not entered'));
      const meta = el('div', 'meta');
      meta.appendChild(el('span', 'pill away', t.ret ? absentDays(t) + (absentDays(t) === 1 ? ' day away' : ' days away') : 'away'));
      if (prDate) { const isPR = t.depart >= prDate; meta.appendChild(el('span', 'pill' + (isPR ? ' pr' : ''), isPR ? 'PR' : 'PRE-PR')); }
      const fl = [t.flightOut, t.flightBack].filter(Boolean).join(' · ');
      if (fl) meta.appendChild(el('span', 'num', fl));
      if (t.reason) meta.appendChild(el('span', null, t.reason));
      mid.append(w, meta);
      if (t.notes) mid.appendChild(el('div', 'tnotes', t.notes));
      const btns = el('div', 'rowbtns');
      const e = el('button', 'link', 'Edit'); e.type = 'button'; e.onclick = () => openForm(t);
      const x = el('button', 'link danger', 'Delete'); x.type = 'button'; x.onclick = () => { confirmId = t.id; renderLog(); };
      btns.append(e, x);
      row.append(d, mid, btns);
      if (confirmId === t.id) {
        const c = el('div', 'confirm'); c.appendChild(el('span', null, 'Delete this trip?'));
        const y = el('button', 'primary', 'Delete trip'); y.type = 'button'; y.onclick = () => { state.trips = state.trips.filter(z => z.id !== t.id); confirmId = null; save(); render(); toast('Trip deleted'); };
        const no = el('button', null, 'Keep'); no.type = 'button'; no.onclick = () => { confirmId = null; renderLog(); };
        c.append(y, no); row.appendChild(c);
      }
      log.appendChild(row);
    }
  }

  // ---------- Status dates ----------
  function fillSettings() {
    const s = state.settings || {};
    $('sPr').value = s.prDate || ''; $('sStart').value = s.trStart || '';
    $('sHasTr').checked = !!s.trStart; $('trField').hidden = !s.trStart;
  }
  $('sHasTr').onchange = () => { $('trField').hidden = !$('sHasTr').checked; };
  $('setForm').addEventListener('submit', e => {
    e.preventDefault(); const err = $('sErr'); err.hidden = true;
    const prDate = $('sPr').value, hasTr = $('sHasTr').checked, trStart = $('sStart').value;
    const fail = m => { err.textContent = m; err.hidden = false; };
    if (!isDate(prDate)) return fail('Enter the date you became a permanent resident.');
    if (prDate > todayStr()) return fail('The PR date cannot be in the future.');
    if (hasTr && !isDate(trStart)) return fail('Enter the first day you were in Canada with temporary status, or untick the box.');
    if (hasTr && trStart >= prDate) return fail('That date must be before your PR date.');
    state.settings = hasTr ? { prDate, trStart } : { prDate };
    save(); render(); $('settingsBox').open = false; toast('Dates saved');
  });

  // ---------- Trips ----------
  function openForm(t) {
    editingId = t ? t.id : null; $('tripForm').hidden = false; $('fErr').hidden = true;
    $('fDepart').value = t?.depart || ''; $('fReturn').value = t?.ret || ''; $('fDest').value = t?.destination || '';
    $('fFlightOut').value = t?.flightOut || ''; $('fFlightBack').value = t?.flightBack || ''; $('fReason').value = t?.reason || ''; $('fNotes').value = t?.notes || '';
    $('saveBtn').textContent = t ? 'Save changes' : 'Save trip'; $('fDepart').focus(); $('tripForm').scrollIntoView({ block: 'nearest' });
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
    if (t.depart > todayStr()) return fail('Log trips once you have left. Future trips are not counted yet.');
    if (editingId) { t.id = editingId; state.trips = state.trips.map(z => z.id === editingId ? t : z); }
    else { t.id = newId(); state.trips.push(t); }
    const wasEditing = !!editingId; closeForm(); save(); render(); toast(wasEditing ? 'Trip updated' : 'Trip saved');
  });

  // ---------- Export ----------
  const CSV_HEAD = ['Departure date', 'Return date', 'Days outside Canada', 'Destination', 'Reason', 'Outbound flight', 'Return flight', 'Status at departure', 'Notes'];
  function csvCell(v) { v = v == null ? '' : String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  const toCsv = rows => '﻿' + rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  $('exportCsv').onclick = () => {
    if (!state.trips.length) return toast('No trips to export yet');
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
        save(); fillSettings(); render(); toast('Backup restored: ' + added + (added === 1 ? ' trip' : ' trips') + ' added');
      } else {
        const { trips, skipped } = tripsFromCsv(text);
        const added = addTrips(trips);
        save(); render();
        toast(added + (added === 1 ? ' trip' : ' trips') + ' imported' + (skipped ? ', ' + skipped + (skipped === 1 ? ' row' : ' rows') + ' skipped (dates must be YYYY-MM-DD)' : ''));
      }
    } catch (x) { toast('Could not import: ' + (x.message || 'unreadable file')); }
  };

  // ---------- Delete all ----------
  $('clearBtn').onclick = () => { $('clearConfirm').hidden = false; };
  $('clearNo').onclick = () => { $('clearConfirm').hidden = true; };
  $('clearYes').onclick = () => {
    state = { settings: null, trips: [] };
    try { localStorage.removeItem(KEY); } catch (_) {}
    $('clearConfirm').hidden = true; fillSettings(); render(); toast('All data deleted');
  };

  // ---------- Start ----------
  load();
  $('storageNote').hidden = canStore;
  fillSettings(); render();
})();
