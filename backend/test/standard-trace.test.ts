import { describe, expect, it } from 'vitest';
import type { PoolClient } from 'pg';
import { SST_ECOSYSTEM_STANDARDS } from '../src/modules/tenant/sst/ecosystem-catalog.generated.js';
import {
  operationalDestination,
  linkedCodes,
  reviewTrace,
  type TraceRow,
} from '../src/modules/tenant/sst/standard-trace.js';
import { resolveVerifiedStandard } from '../src/modules/tenant/sst/ecosystem-service.js';
import { loadAutoEvidence } from '../src/modules/tenant/sst/auto-evidence.js';
import { reviewSchema } from '../src/modules/tenant/sst/annual-reviews.js';

const legal: TraceRow = {
  kind: 'legal',
  standard: '2.1.1, 2.1.1, 5.1.1',
  verified: false,
  due: '2027-02-01',
  scope: 'applies',
};

describe('Conexiones anuales', () => {
  it('resuelve los 60 destinos y conserva año y código', () => {
    const codes = new Set(SST_ECOSYSTEM_STANDARDS.map((s) => s.code));
    expect(codes.size).toBe(60);
    for (const code of codes) {
      const link = operationalDestination(code, 2027);
      expect(link?.href, code).toMatch(/^\/app\//);
      const url = new URL(link!.href, 'https://example.test');
      expect(url.searchParams.getAll('year')).toEqual(['2027']);
      expect(url.searchParams.get('tab')).not.toBe('conexiones');
      expect(link!.href).not.toContain('{code}');
    }
    expect(operationalDestination('7.1.1', 2026)?.href).toContain(
      'standard=7.1.1',
    );
    expect(operationalDestination('9.9.9', 2027)).toBeNull();
  });
  it('vincula sin contar dos veces ni confundir códigos parciales', () => {
    expect(linkedCodes('2.1.1; 2.1.1, 2.1.10')).toEqual(['2.1.1', '2.1.10']);
    const t = reviewTrace(
      [
        legal,
        { ...legal, standard: '2.1.10', verified: true },
        { ...legal, standard: null, due: '', scope: 'pending' },
      ],
      2027,
      '2027-02-02',
    );
    expect(t.forCode('2.1.1')[0]).toMatchObject({
      total: 1,
      pending: 1,
      overdue: 1,
    });
    expect(t.forCode('5.1.1')[0]?.link).toContain('codigo=5.1.1');
    expect(t.forCode('2.7.1')[0]).toMatchObject({
      total: 3,
      pending: 2,
      overdue: 1,
    });
    expect(t.pending).toHaveLength(1);
  });
  it('cuenta amenazas y riesgo residual por separado y respeta fecha límite y decisión pendiente', () => {
    const t = reviewTrace(
      [
        { ...legal, verified: true, scope: 'pending' },
        { ...legal, kind: 'threat' },
        { ...legal, kind: 'residual', verified: true },
      ],
      2027,
      '2027-02-01',
    );
    expect(t.pending.map((r) => r.kind)).toEqual(['legal', 'threat']);
    expect(t.forCode('5.1.1')[1]).toMatchObject({
      kind: 'threat',
      total: 1,
      pending: 1,
      overdue: 0,
    });
    for (const code of ['4.2.1', '4.2.2'])
      expect(t.forCode(code)[1]).toMatchObject({
        kind: 'residual',
        total: 1,
        pending: 0,
      });
    expect(t.forCode('1.1.1')).toHaveLength(1);
  });
  it('normaliza la selección y rechaza códigos mal escritos', () => {
    const data = {
      ...legal,
      title: 'Norma',
      action: 'Actuar',
      responsible: 'SST',
      reason: 'Cambio',
      source: 'https://www.gov.co',
      article: 'Art. 1',
      change: 'new',
      impact: 'Programa',
      starts: '2026-01-01',
      ends: '',
    };
    const input = { data, year: 2027, revision: 0 };
    expect(reviewSchema.parse(input).data).toMatchObject({
      standard: '2.1.1, 5.1.1',
    });
    expect(
      reviewSchema.safeParse({
        ...input,
        data: { ...data, standard: '2.1, 9.9.9' },
      }).success,
    ).toBe(false);
    expect(
      reviewSchema.safeParse({ ...input, data: { ...data, standard: '' } })
        .success,
    ).toBe(true);
  });
  it('protege el soporte clínico incluso con regla automática', () => {
    const result = resolveVerifiedStandard({
      declaredStatus: 'compliant',
      weight: 2,
      validCount: 1,
      expiringCount: 1,
      evidenceRestricted: true,
      autoStatus: 'compliant',
    });
    expect(result).toMatchObject({
      verifiedScore: 0,
      hasAutoEvidence: false,
      hasValidEvidence: false,
    });
  });
  it('distingue estándares sin gestión, con gestión parcial y con soporte válido', async () => {
    const rows = [
      { code: '1.1.1', total: 0, completed: 0, evidenced: 0 },
      { code: '1.1.2', total: 2, completed: 1, evidenced: 0 },
      { code: '1.1.3', total: 3, completed: 2, evidenced: 1 },
    ];
    const client = {
      async query(sql: string, args: unknown[]) {
        if (!sql.includes("sc.auto_rule LIKE 'management_record:%'")) return { rows: [] };
        expect(args).toEqual(['empresa', 2027]);
        return { rows };
      },
    } as unknown as PoolClient;
    const result = await loadAutoEvidence(client, 'empresa', 2027);
    const states = ['non_compliant', 'partial', 'compliant'];
    rows.forEach(({ code, ...metrics }, index) => {
      expect(result.get('management_record:' + code)).toMatchObject({
        status: states[index],
        metrics,
      });
    });
  });

  it('envía la empresa y el año a todas las consultas, sin acreditar controles en ejecución', async () => {
    let calls = 0;
    const client = {
      async query(sql: string, args: unknown[]) {
        expect(args).toEqual(['empresa', 2027]);
        expect(sql).toContain('$2');
        calls++;
        if (sql.includes('FROM sst.risk_controls'))
          return {
            rows: [
              {
                total_risks: 2,
                active_risks: 2,
                controls: 2,
                covered_risks: 1,
                undated_controls: 1,
              },
            ],
          };
        return { rows: [] };
      },
    } as unknown as PoolClient;
    const result = await loadAutoEvidence(client, 'empresa', 2027);
    expect(calls).toBeGreaterThanOrEqual(5);
    const controls = result.get('risk_controls');
    expect(controls?.status).toBe('partial');
    expect(controls?.metrics.undated_controls).toBe(1);
    expect(controls?.summary).toContain('sin fecha de verificación');
  });
});
