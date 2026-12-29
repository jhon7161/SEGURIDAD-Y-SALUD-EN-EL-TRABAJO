import { describe, expect, it } from 'vitest';
import { buildCoverageMatrix } from '../src/modules/tenant/sst/ecosystem-coverage.js';

const baseCatalog = {
  description: 'Estándar de prueba',
  weight: 2,
  sort_order: 1,
  module_hint: 'Módulo de prueba',
  action_path: '/app/sst',
  action_label: 'Abrir',
  module_path: '/app/sst',
  has_workspace: true,
  applicable: true,
};

const baseItem = {
  declaredStatus: 'compliant',
  verifiedStatus: 'verified',
  verifiedLabel: 'Verificado con evidencia',
  verifiedScore: 2,
  verifiedPct: 100,
  evidenceValid: 1,
  evidenceExpiring: 0,
  evidenceExpired: 0,
  evidenceTotal: 1,
  hasValidEvidence: true,
  hasAutoEvidence: false,
  openActions: 0,
  overdueActions: 0,
  dueDate: null,
  missingEvidence: false,
};

describe('matriz de cobertura de los 60 estándares', () => {
  it('una regla vacía no concede cobertura automática', () => {
    const matrix = buildCoverageMatrix({
      year: 2027,
      catalog: [{ ...baseCatalog, code: '1.1.1', title: 'Responsable', cycle: 'planear' }],
      items: [],
      design: { plan: [], training: [] },
      rules: { '1.1.1': {
        selfAssessment: false, verification: false, planActivity: false,
        trainingActivity: false, indicator: false,
      } },
    });
    expect(matrix.rows[0]?.coverage).toMatchObject({ pct: 0, status: 'gap' });
  });

  it('cruza autoevaluación, evidencia, plan y capacitación sin contar canceladas', () => {
    const matrix = buildCoverageMatrix({
      year: 2027,
      catalog: [
        {
          ...baseCatalog,
          code: '2.4.1',
          title: 'Plan anual de trabajo',
          cycle: 'planear',
          sort_order: 1,
        },
        {
          ...baseCatalog,
          code: '1.1.1',
          title: 'Responsable del SG-SST',
          cycle: 'planear',
          sort_order: 2,
          module_hint: null,
          action_path: null,
          action_label: null,
          module_path: null,
          has_workspace: false,
        },
        {
          ...baseCatalog,
          code: '1.1.2',
          title: 'Responsabilidades',
          cycle: 'hacer',
          sort_order: 3,
          applicable: false,
        },
      ],
      items: [
        {
          ...baseItem,
          code: '2.4.1',
          declaredStatus: 'compliant',
        },
        {
          ...baseItem,
          code: '1.1.1',
          declaredStatus: 'pending',
          verifiedStatus: 'pending',
          verifiedLabel: 'Pendiente',
          verifiedScore: 0,
          verifiedPct: 0,
          evidenceValid: 0,
          evidenceTotal: 0,
          hasValidEvidence: false,
          missingEvidence: false,
          overdueActions: 1,
          openActions: 1,
        },
      ],
      design: {
        plan: [
          { standards: ['2.4.1'], status: 'executed' },
          { standards: ['2.4.1'], status: 'cancelled' },
          { standards: ['1.1.1'], status: 'planned' },
        ],
        training: [
          { standards: ['2.4.1'], status: 'cancelled' },
        ],
      },
    });

    const planRow = matrix.rows.find((row) => row.code === '2.4.1')!;
    expect(planRow.coverage).toMatchObject({
      evaluated: true,
      verified: true,
      planned: true,
      trained: false,
      pct: 75,
      status: 'partial',
    });
    expect(planRow.planActivities).toBe(1);
    expect(planRow.planExecuted).toBe(1);
    expect(planRow.trainingActivities).toBe(0);
    expect(planRow.coverage.gaps).toContain('Sin tema en el plan de capacitación');
    expect(planRow.coverage.gaps).not.toContain('Sin actividad en el plan anual');
    expect(planRow.declaredLabel).toBe('Cumple');

    const gapRow = matrix.rows.find((row) => row.code === '1.1.1')!;
    expect(gapRow.coverage).toMatchObject({
      evaluated: false,
      verified: false,
      planned: true,
      trained: false,
      pct: 25,
      status: 'gap',
    });
    expect(gapRow.hasWorkspace).toBe(false);
    expect(gapRow.coverage.gaps).toEqual(
      expect.arrayContaining([
        'Autoevaluación pendiente',
        'Sin tema en el plan de capacitación',
        '1 acción(es) vencida(s)',
      ]),
    );

    const excludedRow = matrix.rows.find((row) => row.code === '1.1.2')!;
    expect(excludedRow.applicable).toBe(false);
    expect(excludedRow.coverage).toMatchObject({
      pct: 100,
      status: 'not_applicable',
    });
    expect(excludedRow.coverage.gaps).toEqual([]);

    expect(matrix.summary).toMatchObject({
      totalStandards: 3,
      applicableStandards: 2,
      notApplicable: 1,
      evaluated: 1,
      verified: 1,
      withPlan: 2,
      withTraining: 0,
      withOpenActions: 1,
      withOverdueActions: 1,
      complete: 0,
      partial: 1,
      gap: 1,
      workspaceCovered: 2,
      guideCovered: 3,
      coveragePct: 50,
    });
  });

  it('declara cobertura completa solo cuando las cuatro fuentes están activas', () => {
    const matrix = buildCoverageMatrix({
      year: 2027,
      catalog: [
        {
          ...baseCatalog,
          code: '2.4.1',
          title: 'Plan anual de trabajo',
          cycle: 'planear',
        },
      ],
      items: [{ ...baseItem, code: '2.4.1' }],
      design: {
        plan: [{ standards: ['2.4.1'], status: 'planned' }],
        training: [{ standards: ['2.4.1'], status: 'executed' }],
      },
    });
    expect(matrix.rows[0]?.coverage).toMatchObject({
      pct: 100,
      status: 'complete',
      gaps: [],
    });
    expect(matrix.summary).toMatchObject({
      complete: 1,
      partial: 0,
      gap: 0,
      coveragePct: 100,
    });
  });

  it('aplica reglas individuales por estándar sin exigir capacitación cuando no aplica', () => {
    const matrix = buildCoverageMatrix({
      year: 2027,
      catalog: [
        {
          ...baseCatalog,
          code: '1.1.1',
          title: 'Responsable del SG-SST',
          cycle: 'planear',
        },
      ],
      items: [{ ...baseItem, code: '1.1.1' }],
      design: {
        plan: [],
        training: [],
      },
      rules: {
        '1.1.1': {
          selfAssessment: true,
          verification: true,
          planActivity: false,
          trainingActivity: false,
          indicator: false,
        },
      },
    });
    const row = matrix.rows[0]!;
    expect(row.coverage).toMatchObject({
      evaluated: true,
      verified: true,
      planned: false,
      trained: false,
      pct: 100,
      status: 'complete',
      gaps: [],
    });
    expect(row.coverage.criteria.map((item) => item.key)).toEqual([
      'self_assessment',
      'verification',
    ]);
    expect(matrix.summary.coveragePct).toBe(100);
  });

  it('exige indicador solo cuando la regla lo declara aplicable', () => {
    const catalog = [
      {
        ...baseCatalog,
        code: '3.3.1',
        title: 'Frecuencia de accidentalidad',
        cycle: 'verificar',
      },
    ];
    const withRule = buildCoverageMatrix({
      year: 2027,
      catalog,
      items: [{ ...baseItem, code: '3.3.1', hasAutoEvidence: false }],
      design: {
        plan: [{ standards: ['3.3.1'], status: 'planned' }],
        training: [{ standards: ['3.3.1'], status: 'planned' }],
      },
      rules: {
        '3.3.1': {
          selfAssessment: true,
          verification: false,
          planActivity: true,
          trainingActivity: true,
          indicator: true,
        },
      },
    });
    expect(withRule.rows[0]!.coverage.pct).toBe(75);
    expect(withRule.rows[0]!.coverage.gaps).toContain('Indicador pendiente');
    const withIndicator = buildCoverageMatrix({
      year: 2027,
      catalog,
      items: [{ ...baseItem, code: '3.3.1', hasAutoEvidence: true }],
      design: {
        plan: [{ standards: ['3.3.1'], status: 'planned' }],
        training: [{ standards: ['3.3.1'], status: 'planned' }],
      },
      rules: {
        '3.3.1': {
          selfAssessment: true,
          verification: false,
          planActivity: true,
          trainingActivity: true,
          indicator: true,
        },
      },
    });
    expect(withIndicator.rows[0]!.coverage.pct).toBe(100);
    expect(withIndicator.rows[0]!.coverage.gaps).not.toContain(
      'Indicador pendiente',
    );
  });

  it('trata un estándar marcado no aplica como exento y lo excluye del promedio', () => {
    const matrix = buildCoverageMatrix({
      year: 2027,
      catalog: [
        {
          ...baseCatalog,
          code: '2.4.1',
          title: 'Plan anual de trabajo',
          cycle: 'planear',
        },
        {
          ...baseCatalog,
          code: '1.1.1',
          title: 'Responsable del SG-SST',
          cycle: 'planear',
        },
      ],
      items: [
        {
          ...baseItem,
          code: '2.4.1',
          declaredStatus: 'not_applicable',
          verifiedStatus: 'not_applicable',
          verifiedLabel: 'No aplica',
          verifiedScore: 2,
          verifiedPct: 100,
          hasValidEvidence: false,
          evidenceValid: 0,
          evidenceTotal: 0,
        },
      ],
      design: { plan: [], training: [] },
    });
    expect(matrix.rows[0]?.coverage.status).toBe('not_applicable');
    expect(matrix.rows[1]?.coverage.status).toBe('gap');
    expect(matrix.summary).toMatchObject({
      applicableStandards: 1,
      notApplicable: 1,
      coveragePct: 0,
    });
  });
});
