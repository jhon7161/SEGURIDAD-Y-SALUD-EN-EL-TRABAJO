import { it, expect } from 'vitest';
import {
  ecosystemDesignSchema,
  executionReviewSchema,
} from '../src/modules/tenant/sst/ecosystem-schemas.js';
const review = {
  date: '2024-02-29',
  outcome: 'effective',
  note: 'Ajustes comprobados en campo',
};
it.each(['2025-02-29', '2099-12-01', ''])(
  'rechaza fecha inválida o futura %s',
  (date) => {
    expect(executionReviewSchema.safeParse({ ...review, date }).success).toBe(
      false,
    );
  },
);
it('exige sustento para emitir una valoración', () => {
  expect(
    executionReviewSchema.safeParse({ ...review, note: '  ' }).success,
  ).toBe(false);
  expect(
    executionReviewSchema.safeParse({ ...review, outcome: 'pending', note: '' })
      .success,
  ).toBe(true);
});
it('conserva la revisión en los dos planes y admite actividades anteriores', () => {
  const item = { id: 'a', status: 'executed', execution_review: review };
  const design = ecosystemDesignSchema.parse({
    plan: [
      { ...item, activity: 'Acción' },
      { id: 'old', activity: 'Anterior', status: 'executed' },
    ],
    training: [{ ...item, topic: 'Tema' }],
  });
  expect(design.plan?.[0]?.execution_review).toEqual(review);
  expect(design.training?.[0]?.execution_review).toEqual(review);
  expect(design.plan?.[1]?.execution_review).toBeUndefined();
});
