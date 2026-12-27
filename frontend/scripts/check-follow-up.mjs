import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
const source = readFileSync(
  new URL('../src/features/tenant/sst/followUp.ts', import.meta.url),
  'utf8',
);
const { weekEnd, followUp, groupControls } = await import(
  'data:text/javascript,' + encodeURIComponent(stripTypeScriptTypes(source))
);
const today = '2026-12-26',
  end = weekEnd(today);
assert.equal(end, '2027-01-02');
assert.equal(weekEnd('2028-02-22'), '2028-02-29');
const control = {
  status: 'pendiente',
  due_date: today,
  responsible: 'SST',
  risk_assessment_id: 'a',
};
const check = (...records) =>
  followUp(records, today, end, false, false, false);
assert.deepEqual(check(control), new Set(['all', 'soon']));
assert.deepEqual(check({ ...control, due_date: end }), check(control));
assert.deepEqual(
  check({ ...control, due_date: '2027-01-03' }),
  new Set(['all']),
);
for (const status of ['cerrado', 'verificado'])
  assert.equal(check({ ...control, status, due_date: '2020-01-01' }).size, 0);
const old = {
  ...control,
  due_date: '2026-01-01',
  responsible: ' ',
  status: 'implementado',
};
assert.deepEqual(
  check(old, old),
  new Set(['all', 'overdue', 'missing', 'verify']),
);
assert.deepEqual(
  check({ ...control, due_date: null }),
  new Set(['all', 'missing']),
);
assert.deepEqual(
  followUp([], today, end, true, true, true),
  new Set(['review', 'evaluate', 'event', 'all']),
);
const grouped = groupControls([
  control,
  old,
  { ...control, risk_assessment_id: 'b' },
]);
assert.equal(grouped.size, 2);
assert.equal(grouped.get('a').length, 2);
console.log('OK · Fechas, prioridades, cierres y agrupación por valoración');
