import { describe, expect, it } from 'vitest';
import {
  evaluateLegalRule,
  resolveLegalEngine,
  type LegalAlertRow,
  type LegalNormRow,
  type LegalRequirementRow,
} from '../src/modules/tenant/sst/legal-engine-core.js';
import {
  legalAppliesRuleSchema,
  legalNormInputSchema,
} from '../src/modules/tenant/sst/legal-engine.js';

const context = {
  workers: 22,
  riskLevel: 'V',
  packages: ['riesgo_electrico'],
  features: ['pesv'],
};

const normBase = {
  id: 'n1',
  tenant_id: null,
  norm_key: 'resolucion-4272-2021',
  name: 'Resolución 4272 de 2021',
  year: 2021,
  category: 'riesgos' as const,
  status: 'vigente' as const,
  base: true,
  official_url: 'https://example.org/norma',
  source_label: 'Gestor Normativo',
  note: null,
  tags: ['alturas'],
  applies_rule: { any: [{ package: 'trabajo_en_alturas' }] },
  reviewed_at: '2026-12-21',
  sort_order: 1,
  is_active: true,
} satisfies LegalNormRow;

const normConditional = {
  ...normBase,
  id: 'n2',
  norm_key: 'resolucion-40284-2026',
  name: 'Resolución 40284 de 2026',
  base: false,
  applies_rule: {
    any: [
      { package: 'riesgo_electrico' },
      { feature: 'pesv', minWorkers: 100 },
    ],
  },
  sort_order: 2,
} satisfies LegalNormRow;

const normPendingRule = {
  ...normBase,
  id: 'n3',
  norm_key: 'resolucion-0491-2020',
  name: 'Resolución 0491 de 2020',
  base: false,
  applies_rule: { any: [{ package: 'espacios_confinados' }] },
  sort_order: 3,
} satisfies LegalNormRow;

const requirement = (
  key: string,
  normKey: string,
  sort: number,
  extra: Partial<LegalRequirementRow> = {},
): LegalRequirementRow => ({
  id: key,
  tenant_id: null,
  norm_id: 'n1',
  norm_key: normKey,
  requirement_key: key,
  article: `Artículo ${sort}`,
  requirement: `Requisito ${sort}`,
  applies_to: 'Toda la empresa',
  responsible: 'SST',
  evidence: 'Documento',
  standard_codes: [],
  applies_rule: { always: true },
  sort_order: sort,
  is_active: true,
  ...extra,
});

const alert = (): LegalAlertRow => ({
  id: 'a1',
  tenant_id: null,
  alert_key: 'alerta-1',
  norm_key: 'resolucion-4272-2021',
  norm_name: 'Resolución 4272 de 2021',
  published_date: '2026-12-01',
  severity: 'critical',
  title: 'Alerta de prueba',
  summary: 'Resumen de la alerta',
  source_url: 'https://example.org/alerta',
  action: 'Revisar',
  is_active: true,
});

describe('motor normativo configurable', () => {
  it('evalúa reglas por actividad, módulo, plantilla y riesgo', () => {
    const byPackage = evaluateLegalRule(
      { any: [{ package: 'riesgo_electrico' }] },
      context,
    );
    expect(byPackage).toMatchObject({
      applies: true,
      matchedBy: 'package',
      source: 'rule',
    });
    expect(byPackage.reason).toContain('Riesgo eléctrico');

    const missingPackage = evaluateLegalRule(
      { any: [{ package: 'construccion' }] },
      context,
    );
    expect(missingPackage).toMatchObject({
      applies: false,
      matchedBy: 'package',
    });

    const featureAndWorkers = evaluateLegalRule(
      {
        all: [{ feature: 'pesv' }, { minWorkers: 30, maxWorkers: 50 }],
      },
      context,
    );
    expect(featureAndWorkers.applies).toBe(false);

    const feature = evaluateLegalRule({ any: [{ feature: 'pesv' }] }, context);
    expect(feature).toMatchObject({ applies: true, matchedBy: 'feature' });

    const risk = evaluateLegalRule(
      { any: [{ riskLevels: ['IV', 'V'] }] },
      context,
    );
    expect(risk).toMatchObject({ applies: true, matchedBy: 'risk' });

    expect(evaluateLegalRule({ always: true }, context).applies).toBe(true);
    expect(evaluateLegalRule({ always: false }, context).applies).toBe(false);
  });

  it('valida reglas y configuración de norma', () => {
    expect(legalAppliesRuleSchema.safeParse({}).success).toBe(false);
    expect(
      legalAppliesRuleSchema.safeParse({ any: [{ package: 'x' }] }).success,
    ).toBe(true);
    expect(
      legalAppliesRuleSchema.safeParse({
        all: [{ minWorkers: 20, maxWorkers: 10 }],
      }).success,
    ).toBe(false);
    expect(
      legalNormInputSchema.safeParse({
        name: 'Norma propia',
        year: 2026,
        category: 'marco',
      }).success,
    ).toBe(true);
    expect(
      legalNormInputSchema.safeParse({
        name: 'Norma propia',
        year: 2026,
        category: 'marco',
        official_url: 'ftp://example.org',
      }).success,
    ).toBe(false);
  });

  it('resuelve catálogo agrupado, aplicabilidad, overrides y alertas', () => {
    const resolved = resolveLegalEngine({
      context,
      norms: [normPendingRule, normBase, normConditional],
      requirements: [
        requirement('resolucion-4272-2021', 'resolucion-4272-2021', 0),
        requirement('resolucion-40284-2026', 'resolucion-40284-2026', 0),
        requirement('resolucion-0491-2020', 'resolucion-0491-2020', 0),
      ],
      alerts: [alert()],
      overrides: [],
    });
    const baseNorm = resolved.norms.find(
      (item) => item.id === 'resolucion-4272-2021',
    )!;
    expect(baseNorm.applicability).toMatchObject({
      applies: true,
      source: 'base',
      matchedBy: 'base',
    });
    expect(baseNorm.applicability.reason).toContain('Norma base del catálogo');

    const conditional = resolved.norms.find(
      (item) => item.id === 'resolucion-40284-2026',
    )!;
    expect(conditional.applicability).toMatchObject({
      applies: true,
      source: 'rule',
      matchedBy: 'package',
    });

    const excluded = resolved.norms.find(
      (item) => item.id === 'resolucion-0491-2020',
    )!;
    expect(excluded.applicability.applies).toBe(false);
    expect(excluded.applicability.reason).toContain('Espacios confinados');

    const withOverrides = resolveLegalEngine({
      context,
      norms: [normPendingRule, normBase, normConditional],
      requirements: [
        requirement('resolucion-4272-2021', 'resolucion-4272-2021', 0),
        requirement('resolucion-40284-2026', 'resolucion-40284-2026', 0),
        requirement('resolucion-0491-2020', 'resolucion-0491-2020', 0),
      ],
      alerts: [alert()],
      overrides: [
        {
          target_type: 'norm',
          target_key: 'resolucion-0491-2020',
          applies: true,
          reason: 'Ingreso a tanques en sede propia',
        },
        {
          target_type: 'requirement',
          target_key: 'resolucion-4272-2021',
          applies: false,
          reason: 'Sin tareas en alturas certificadas',
        },
      ],
    });
    const forcedIncluded = withOverrides.norms.find(
      (item) => item.id === 'resolucion-0491-2020',
    )!;
    expect(forcedIncluded.applicability).toMatchObject({
      applies: true,
      source: 'override',
      matchedBy: 'override',
      forced: true,
    });
    expect(forcedIncluded.applicability.reason).toContain('tanques');
    const forcedExcluded = withOverrides.norms.find(
      (item) => item.id === 'resolucion-4272-2021',
    )!;
    expect(forcedExcluded.applicability).toMatchObject({
      applies: false,
      source: 'override',
    });
    expect(withOverrides.alerts[0]).toMatchObject({
      id: 'alerta-1',
      severity: 'critical',
      sourceUrl: 'https://example.org/alerta',
    });
    expect(withOverrides.summary).toMatchObject({
      norms: 3,
      requirements: 3,
      applicable: 2,
      notApplicable: 1,
      overrides: 2,
      alerts: 1,
    });
  });

  it('agrupa varios requisitos de una norma sin romper el normograma', () => {
    const groupedNorm = {
      ...normBase,
      id: 'n4',
      norm_key: 'decreto-1072-2015',
      name: 'Decreto 1072 de 2015',
      base: true,
      applies_rule: { always: true },
      sort_order: 0,
    } satisfies LegalNormRow;
    const resolved = resolveLegalEngine({
      context,
      norms: [groupedNorm],
      requirements: [
        requirement('decreto-1072-2015', 'decreto-1072-2015', 0, {
          article: 'Libro 2, Parte 2, Título 4, Capítulo 6',
          requirement: 'Implementar el SG-SST',
        }),
        requirement(
          'decreto-1072-2015-art-2-2-4-6-1',
          'decreto-1072-2015',
          1,
          {
            article: 'Artículo 2.2.4.6.1',
            requirement: 'Aplicar el SG-SST a todos los empleadores',
          },
        ),
      ],
      alerts: [],
      overrides: [],
    });
    expect(resolved.catalog).toHaveLength(2);
    expect(resolved.norms).toHaveLength(1);
    expect(resolved.norms[0]).toMatchObject({
      id: 'decreto-1072-2015',
      requirementCount: 2,
      base: true,
    });
    expect(resolved.norms[0]?.requirements).toHaveLength(2);
    expect(resolved.norms[0]?.article).toContain('2 requisitos');
    expect(resolved.summary).toMatchObject({
      norms: 1,
      requirements: 2,
      applicable: 2,
    });
  });
});
