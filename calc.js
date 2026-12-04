// Physical presence calculation for Canadian citizenship
// (Citizenship Act s.5(1)(c), rules for applications received on or after October 11, 2017)
//
// - 1,095 days are needed in the 5 years before the day the application is signed.
//   The signing day itself does not count.
// - Each day in Canada as a permanent resident (PR) counts as 1 day.
// - Each day in Canada as an authorized temporary resident or protected person before PR
//   counts as half a day, with a maximum credit of 365 days.
// - The days you leave and return to Canada count as days in Canada. Only full days
//   outside Canada are absences.
//
// This file has no page or storage code. It runs in the browser (as window.CitizenshipCalc)
// and in Node (require("./calc.js")) so the page and the tests use the same math.

(function (root) {
  const DAY = 86400000;
  const NEEDED = 1095;
  const TR_CAP = 365;

  // Dates are handled as whole day numbers (days since 1970-01-01, UTC) to avoid time zone bugs.
  const toN = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d) / DAY; };
  const toS = n => new Date(n * DAY).toISOString().slice(0, 10);
  function minus5y(n) { const d = new Date(n * DAY); d.setUTCFullYear(d.getUTCFullYear() - 5); return Math.round(d.getTime() / DAY); }
  const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toS(toN(s)) === s;

  // Full days outside Canada for one finished trip
  function absentDays(t) { if (!t.depart || !t.ret) return 0; return Math.max(0, toN(t.ret) - toN(t.depart) - 1); }

  // settings: { prDate: "YYYY-MM-DD", trStart?: "YYYY-MM-DD" (first day in Canada with temporary status; omit if none) }
  // trips:    [{ depart: "YYYY-MM-DD", ret?: "YYYY-MM-DD" }]  (no ret = still away)
  // todayStr: "YYYY-MM-DD"
  function compute(settings, trips, todayStr) {
    if (!isDate(settings.prDate)) throw new Error('A valid PR date is required');
    const pr = toN(settings.prDate);
    const hasTR = isDate(settings.trStart) && toN(settings.trStart) < pr;
    const start = hasTR ? toN(settings.trStart) : pr;
    const today = toN(todayStr);
    const horizon = Math.max(today, pr) + 365 * 8;
    const len = horizon - start + 1;

    // Mark every full day spent outside Canada
    const absent = new Uint8Array(len);
    for (const t of trips) {
      if (!isDate(t.depart)) continue;
      const a = toN(t.depart) + 1;
      const b = isDate(t.ret) ? toN(t.ret) - 1 : today; // still away: absent through today, assumed back after
      for (let n = Math.max(a, start); n <= Math.min(b, horizon); n++) absent[n - start] = 1;
    }

    // Running totals so any date window can be summed quickly
    const trP = new Float64Array(len + 1), prP = new Float64Array(len + 1), abP = new Float64Array(len + 1);
    for (let i = 0; i < len; i++) {
      const n = start + i, here = absent[i] ? 0 : 1;
      trP[i + 1] = trP[i] + (n < pr ? here : 0);
      prP[i + 1] = prP[i] + (n >= pr ? here : 0);
      abP[i + 1] = abP[i] + absent[i];
    }
    const range = (P, a, b) => { a = Math.max(a, start); b = Math.min(b, horizon); return b < a ? 0 : P[b - start + 1] - P[a - start]; };

    // Totals for an application signed on day D (window: 5 years before D, up to D - 1)
    function at(D) {
      const ws = minus5y(D), we = D - 1;
      const trDays = range(trP, ws, we), prDays = range(prP, ws, we);
      const trCredit = Math.min(TR_CAP, trDays * 0.5);
      return { windowStart: toS(ws), windowEnd: toS(we), trDays, trCredit, prDays, absentIn: range(abP, ws, we), total: trCredit + prDays };
    }

    const now = at(today + 1); // counting today as a day in Canada
    let eligible = null;
    for (let D = Math.max(today, pr + 1); D <= horizon; D++) { if (at(D).total >= NEEDED) { eligible = D; break; } }
    return {
      now,
      eligible,
      eligibleStr: eligible != null ? toS(eligible) : null,
      daysLeft: eligible != null ? Math.max(0, eligible - today) : null,
      atEligible: eligible != null ? at(eligible) : null,
      hasTR,
    };
  }

  const api = { compute, absentDays, toN, toS, isDate, NEEDED, TR_CAP };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CitizenshipCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
