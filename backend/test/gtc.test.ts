import { expect, it } from 'vitest';
import { scoreGtc } from '../src/modules/tenant/risks/service.js';
import { evaluation } from '../src/modules/tenant/risks/schemas.js';
const base = { year: 2026, revision: 0, controls: [], reason: 'Prueba' };
it.each([
  [10, 4, 60, 2400, 'I'],
  [10, 1, 60, 600, 'I'],
  [2, 2, 60, 240, 'II'],
  [6, 1, 25, 150, 'II'],
  [2, 2, 10, 40, 'III'],
  [2, 1, 10, 20, 'IV'],
  ['B', 1, 10, null, 'IV'],
])('ND %s NE %s NC %s', (nd, ne, nc, nr, level) => {
  expect(scoreGtc(evaluation.parse({ ...base, nd, ne, nc }))).toMatchObject({
    nr,
    level,
  });
});
it('rechaza factores fuera de escala', () =>
  expect(evaluation.safeParse({ ...base, nd: 5, ne: 5, nc: 5 }).success).toBe(
    false,
  ));
