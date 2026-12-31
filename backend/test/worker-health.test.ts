import { describe, expect, it } from 'vitest';
import {
  buildWorkerHealthSummary,
  workerHealthQuerySchema,
  type WorkerExam,
  type WorkerRecommendation,
  type WorkerSveRecord,
} from '../src/modules/tenant/emo/worker-health.js';

const exam = (extra: Partial<WorkerExam> = {}): WorkerExam => ({
  id: 'exam-1',
  exam_type: 'periodico',
  status: 'performed',
  scheduled_date: '2026-01-10',
  performed_date: '2026-01-12',
  provider_name: 'IPS demo',
  concept: 'apto_con_restricciones',
  result_summary: 'Usar lentes',
  document_path: 'demo/exam.pdf',
  recommendations_document_path: null,
  next_exam_date: '2026-12-01',
  notes: null,
  created_at: '2026-01-12T10:00:00Z',
  paraclinicals: [],
  ...extra,
});

const recommendation = (
  extra: Partial<WorkerRecommendation> = {},
): WorkerRecommendation => ({
  id: 'rec-1',
  exam_id: 'exam-1',
  kind: 'restriction',
  description: 'No levantar más de 10 kg',
  is_permanent: false,
  start_date: '2026-01-12',
  end_date: '2027-01-12',
  max_risk_level: null,
  status: 'active',
  notes: null,
  created_at: '2026-01-12T10:00:00Z',
  ...extra,
});

const sve = (extra: Partial<WorkerSveRecord> = {}): WorkerSveRecord => ({
  id: 'sve-1',
  program: 'osteomuscular',
  record_kind: null,
  sve_year: 2026,
  status: 'in_progress',
  progress: 25,
  title: 'SVE Osteomuscular · Ana',
  description: null,
  start_date: '2026-02-01',
  due_date: '2026-11-30',
  evidence_path: null,
  evidence_name: null,
  inclusion_criteria: 'Riesgo biomecánico',
  last_evaluation_date: '2026-01-12',
  next_evaluation_date: '2026-11-30',
  findings: 'Lumbalgia',
  restrictions: null,
  recommendations: null,
  application_date: null,
  next_application_date: null,
  risk_level: null,
  coverage: null,
  provider: null,
  sst_responsible: null,
  intervention_plan: null,
  created_at: '2026-02-01T10:00:00Z',
  ...extra,
});

const exposure = {
  assessment_id: 'assessment-1',
  hazard: 'Carga física',
  factor: 'biomecanico',
  task: 'Levantar cajas',
  exposure_route: 'Respiratoria',
  risk_score: 80,
  decision: 'confirmed',
  frequency: 'frecuente',
  minutes: 120,
  rationale: 'Tarea confirmada en campo',
  revision: 2,
  recorded_at: '2026-03-01T10:00:00Z',
};

describe('resumen ocupacional individual', () => {
  it('valida vistas y paginación del historial ocupacional', () => {
    expect(workerHealthQuerySchema.parse({})).toEqual({
      view: 'summary',
      page: 1,
      pageSize: 20,
    });
    expect(
      workerHealthQuerySchema.parse({
        year: '2026',
        view: 'history',
        page: '2',
        pageSize: '50',
      }),
    ).toEqual({ year: 2026, view: 'history', page: 2, pageSize: 50 });
    expect(
      workerHealthQuerySchema.safeParse({ pageSize: '101' }).success,
    ).toBe(false);
  });

  it('cruza EMO, recomendaciones, SVE y exposición con brechas de seguimiento', () => {
    const summary = buildWorkerHealthSummary({
      exams: [exam({ next_exam_date: '2026-12-01' })],
      recommendations: [
        recommendation(),
        recommendation({
          id: 'rec-2',
          kind: 'recommendation',
          description: 'Pausas activas',
          is_permanent: false,
          end_date: '2026-01-01',
        }),
        recommendation({
          id: 'rec-3',
          kind: 'restriction',
          status: 'closed',
        }),
      ],
      sveRecords: [sve(), sve({ id: 'sve-2', status: 'completed' })],
      exposures: [exposure],
      today: '2026-12-29',
    });
    expect(summary).toMatchObject({
      latest_exam_date: '2026-01-12',
      latest_exam_concept: 'apto_con_restricciones',
      next_exam_date: '2026-12-01',
      total_exams: 1,
      performed_exams: 1,
      pending_exams: 0,
      active_restrictions: 1,
      active_recommendations: 0,
      sve_active: 1,
      sve_programs: ['osteomuscular'],
      sve_due: 1,
      confirmed_exposures: 1,
    });
    expect(summary.gaps).toEqual(
      expect.arrayContaining([
        'EMO vencido',
        '1 seguimiento(s) SVE vencido(s)',
      ]),
    );
    expect(summary.gaps).not.toContain('Sin EMO realizado');
    expect(summary.gaps).not.toContain(
      'Exposición confirmada sin programa SVE activo',
    );
  });

  it('solo cuenta medidas que ya empezaron y siguen vigentes en Colombia', () => {
    const summary = buildWorkerHealthSummary({
      exams: [], exposures: [], sveRecords: [], today: '2026-12-31',
      recommendations: [
        recommendation({ start_date: '2027-01-01', is_permanent: true }),
        recommendation({ start_date: '2026-12-31', end_date: '2026-12-31' }),
        recommendation({ start_date: null, end_date: '2026-12-30' }),
      ],
    });
    expect(summary.active_restrictions).toBe(1);
  });

  it('reporta ausencia de EMO y de programa SVE cuando hay exposición confirmada', () => {
    const summary = buildWorkerHealthSummary({
      exams: [
        exam({
          status: 'scheduled',
          performed_date: null,
          concept: null,
          next_exam_date: null,
          scheduled_date: '2027-01-15',
        }),
      ],
      recommendations: [],
      sveRecords: [],
      exposures: [exposure],
      today: '2026-12-29',
    });
    expect(summary).toMatchObject({
      total_exams: 1,
      performed_exams: 0,
      pending_exams: 1,
      confirmed_exposures: 1,
      sve_active: 0,
      sve_due: 0,
    });
    expect(summary.gaps).toEqual(
      expect.arrayContaining([
        'Sin EMO realizado',
        'Exposición confirmada sin programa SVE activo',
      ]),
    );
  });

  it('marca EMO próximo a vencer dentro de 30 días', () => {
    const summary = buildWorkerHealthSummary({
      exams: [exam({ next_exam_date: '2027-01-15' })],
      recommendations: [],
      sveRecords: [],
      exposures: [],
      today: '2026-12-29',
    });
    expect(summary.gaps).toContain('EMO próximo a vencer');
  });
});
