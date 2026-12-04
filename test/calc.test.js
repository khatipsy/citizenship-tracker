// Known-answer tests for calc.js. Run with: node --test
// Each expected date was worked out by hand from IRCC's counting rules.
const test = require('node:test');
const assert = require('node:assert/strict');
const { compute, absentDays, toN, toS } = require('../calc.js');

const plus = (s, days) => toS(toN(s) + days);

test('PR only, no trips: eligible after 1,095 days in Canada', () => {
  const r = compute({ prDate: '2020-01-01' }, [], '2020-01-01');
  assert.equal(r.eligibleStr, '2022-12-31'); // 2020-01-01 + 1,095 days
  assert.equal(r.hasTR, false);
});

test('A 12-day trip pushes eligibility back by the 10 full days away', () => {
  const trips = [{ depart: '2020-06-01', ret: '2020-06-12' }];
  const r = compute({ prDate: '2020-01-01' }, trips, '2020-01-01');
  assert.equal(r.eligibleStr, '2023-01-10');
});

test('Leaving one day and returning the next costs nothing', () => {
  const trips = [{ depart: '2020-06-01', ret: '2020-06-02' }];
  const r = compute({ prDate: '2020-01-01' }, trips, '2020-01-01');
  assert.equal(r.eligibleStr, '2022-12-31');
  assert.equal(absentDays(trips[0]), 0);
});

test('Pre-PR credit is capped at 365 days', () => {
  // Four years in Canada before PR: far more than 730 days, so the full 365 applies
  // and only 730 PR days are needed.
  const r = compute({ trStart: '2015-01-01', prDate: '2019-01-01' }, [], '2019-01-01');
  assert.equal(r.eligibleStr, '2020-12-31'); // 2019-01-01 + 730 days
  assert.equal(r.atEligible.trCredit, 365);
});

test('Pre-PR days count as half days', () => {
  // 184 days before PR = 92 days of credit, so 1,003 PR days are needed
  const r = compute({ trStart: '2018-07-01', prDate: '2019-01-01' }, [], '2019-01-01');
  assert.equal(r.atEligible.trCredit, 92);
  assert.equal(r.eligibleStr, plus('2019-01-01', 1003));
});

test('A trip with no return date counts as away through today', () => {
  const trips = [{ depart: '2021-03-01' }];
  const r = compute({ prDate: '2020-01-01' }, trips, '2021-03-11');
  assert.equal(r.now.absentIn, 10); // March 2 to March 11
});

test('A trip before PR reduces the pre-PR credit, not the PR days', () => {
  const base = compute({ trStart: '2018-07-01', prDate: '2019-01-01' }, [], '2019-01-01');
  const away = compute({ trStart: '2018-07-01', prDate: '2019-01-01' }, [{ depart: '2018-08-01', ret: '2018-08-22' }], '2019-01-01');
  assert.equal(base.atEligible.trDays - away.atEligible.trDays, 20);
  assert.equal(away.eligibleStr, plus(base.eligibleStr, 10)); // 20 half days = 10 days later
});

test('A missing PR date is rejected', () => {
  assert.throws(() => compute({}, [], '2020-01-01'));
});
