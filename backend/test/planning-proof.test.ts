import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import {
  assertEvaluationReady,
  planningCodes,
  planningResults,
  planningSql,
  type Snapshot,
} from '../src/modules/tenant/sst/planning-proof.js';
import { resolveVerifiedStandard } from '../src/modules/tenant/sst/ecosystem-service.js';
import { createFakePool, ok } from './helpers/fake-db.js';

const today = '2025-09-01';
const evaluation = {
  evaluator_name: 'Ana',
  evaluator_role: 'sst',
  evaluation_date: '2025-01-15',
};
const activity = {
  activity: 'Inspección',
  responsible: 'Ana',
  objective: 'Prevención',
  objective_id: 'obj1',
  start_date: '2025-02-01',
  end_date: '2025-11-01',
};
const meta = {
  year: 2025,
  responsible: 'Ana',
  approved_by: 'Dirección',
  approval_date: '2025-01-01',
};
const complete = (data: unknown) => ({ status: 'complete', data });
const snapshot: Snapshot = {
  total: 5,
  evaluated: 5,
  legal_total: 1,
  legal_checked: 1,
  files: ['2.4.1', '2.6.1', '2.8.1', '2.9.1', '2.10.1', '2.11.1'],
  channels: ['Buzón SST'],
  overdue_codes: [],
  providers: [
    {
      provider_legal_name: 'Servicios SAS',
      provider_tax_id: '123',
      document_number: 'C-1',
      provider_type: 'Contratista',
      file_path: 'contrato.pdf',
      document_date: '2025-01-01',
      legal_status: 'Verificado',
      legal_verified_at: '2025-02-01',
      work_plan_path: 'plan.pdf',
      social_security_path: 'ss.pdf',
      legal_documents: ['chamber', 'rut', 'sgsst', 'arl'].map((kind) => ({
        kind,
        path: kind + '.pdf',
      })),
    },
  ],
  records: {
    '2.8.1': complete([
      {
        cells: {
          channel: ' Buzón  sst ',
          purpose: 'Reportar',
          responsible: 'Ana',
          frequency: 'Permanente',
          auto_report: 'Sí',
          evidence: 'Acta',
        },
      },
    ]),
    '2.9.1': complete([
      {
        cells: {
          request_date: '2025-04-01',
          item: 'Equipo',
          intended_use: 'Planta',
          need: 'Reemplazo',
          sst_specifications: 'Control',
          alternatives: 'Modelos',
          evaluation: 'Ensayo',
          decision: 'Aprobada',
          responsible: 'Ana',
          evidence: 'Acta',
        },
      },
    ]),
    '2.10.1': complete([
      {
        cells: {
          provider: 'SERVICIOS SAS',
          contract: 'C-1',
          service: 'Obra',
          criteria: 'SST',
          evaluation_date: '2025-02-01',
          result: 'Aprobado',
          status: 'Vigente',
          responsible: 'Ana',
          evidence: 'Acta',
        },
      },
    ]),
    '2.11.1': complete([
      {
        cells: {
          change_date: '2025-04-01',
          change: 'Obra',
          change_type: 'Proceso',
          origin: 'Interno',
          impact_level: 'Alto',
          impact: 'Ruido',
          actions: 'Aislar',
          responsible: 'Ana',
          approval: 'Gerente',
          approval_status: 'Aprobado',
          status: 'Cerrado',
          evidence: 'Acta',
        },
      },
    ]),
    '2.2.1': complete(
      [1, 2, 3].map((n) => ({
        id: 'obj' + n,
        source_ref: 'decree-1072-objective-' + n,
        cells: {
          objective: 'Objetivo ' + n,
          indicator: 'Casos',
          goal: 0,
          period: 'Anual',
          responsible: 'Ana',
        },
      })),
    ),
    '2.3.1': complete(evaluation),
    '2.4.1': complete({ meta, activities: [activity] }),
    '2.5.1': complete([
      {
        cells: {
          document: 'Acta',
          document_type: 'Acta',
          responsible: 'Ana',
          retention: '20 años',
          location: 'Digital',
          date: '2025-01-01',
        },
      },
    ]),
    '2.6.1': complete([
      {
        cells: {
          report_date: '2025-02-01',
          audience: 'Gerencia',
          results: 'Avance',
          decisions: 'Contratar',
          responsible: 'Ana',
          evidence: 'Acta',
        },
      },
    ]),
    '2.7.1': complete([
      {
        cells: {
          norm: 'Norma',
          requirement: 'Requisito',
          responsible: 'Ana',
          evidence: 'Informe',
          compliance: 'No cumple',
        },
      },
    ]),
  },
};
const status = (code: string, s: Snapshot) =>
  planningResults(s, 2025, today).get('management_record:' + code)?.status;
it.each(planningCodes)(
  'verifica %s y no acredita borradores ni PDF aislado',
  (code) => {
    expect(status(code, snapshot)).toBe('compliant');
    const draft = structuredClone(snapshot);
    draft.records![code]!.status = 'in_progress';
    expect(status(code, draft)).toBe('partial');
    expect(
      resolveVerifiedStandard({
        code,
        declaredStatus: 'compliant',
        validCount: 1,
        expiringCount: 0,
        weight: 2,
        autoStatus: 'partial',
      }).verifiedScore,
    ).toBe(0);
  },
);
it('detecta fecha imposible, objetivo ajeno y soporte faltante', () => {
  for (const change of [
    { objective_id: 'other' },
    { start_date: '2025-02-30' },
    { end_date: '2024-12-31' },
  ]) {
    const s = structuredClone(snapshot);
    s.records!['2.4.1'] = complete({
      meta,
      activities: [{ ...activity, ...change }],
    });
    expect(status('2.4.1', s)).toBe('partial');
  }
  for (const code of ['2.4.1', '2.6.1'])
    expect(status(code, { ...snapshot, files: [] })).toBe('partial');
});
it('no acredita filas incompletas o pendientes', () => {
  for (const code of ['2.2.1', '2.5.1', '2.6.1', '2.7.1']) {
    const s = structuredClone(snapshot);
    (s.records![code]!.data as unknown[]).push({
      cells: { responsible: 'Ana' },
    });
    expect(status(code, s)).toBe('partial');
  }
  expect(status('2.7.1', { ...snapshot, legal_checked: 0 })).toBe('partial');
  expect(status('2.3.1', { ...snapshot, evaluated: 4 })).toBe('partial');
});
it('impide completar una evaluación parcial o de otra vigencia en el servidor', async () => {
  const fake = createFakePool(() => ok([{ total: 5, evaluated: 4 }]));
  const client = await fake.pool.connect();
  await expect(
    assertEvaluationReady(client, 'demo', 2025, evaluation, today),
  ).rejects.toThrow(/estándares/);
  client.release();
  expect(
    status('2.3.1', {
      ...snapshot,
      records: {
        '2.3.1': complete({ ...evaluation, evaluation_date: '2024-12-01' }),
      },
    }),
  ).toBe('partial');
});
it('aísla las fichas, usa la última revisión legal y excluye la propia evaluación', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
    CREATE SCHEMA sst;
      CREATE SCHEMA app;
      CREATE FUNCTION app.sst_evidence_object_present(int) RETURNS boolean LANGUAGE sql AS 'SELECT true';
    CREATE TABLE sst.annual_reviews(tenant_id text,year int,kind text,entry_id int,revision int,payload jsonb);
    CREATE TABLE sst.standard_records_annual(tenant_id text,year int,standard_code text,status text,payload jsonb,deleted_at date);
    CREATE TABLE sst.self_assessments(id int,tenant_id text,year int);
    CREATE TABLE sst.self_assessment_items(assessment_id int,tenant_id text,standard_id int,is_applicable boolean,status text);
    CREATE TABLE sst.standards_catalog(id int,code text);
    CREATE TABLE sst.standard_evidence(id int,tenant_id text,standard_code text,year int,signed_date date,expires_at date,file_path text,deleted_at date,created_at timestamptz);
    CREATE TABLE sst.communication_channels(tenant_id text,label text,value text,is_active boolean,deleted_at date);
    INSERT INTO sst.communication_channels VALUES ('demo','SST','buzón',true,NULL),('otra','externo','buzón',true,NULL),('demo','Baja','inactivo',false,NULL);
    CREATE TABLE sst.management_records(standard_codes text[],due_date date,id int,tenant_id text,record_type text,metadata jsonb,status text,deleted_at date,created_at timestamptz);
    INSERT INTO sst.management_records(tenant_id,standard_codes,due_date,record_type,status,metadata) VALUES
      ('demo','{2.10.1}','2020-01-02','mejora','open','{"year":2025}'),
      ('demo','{2.8.1}','2020-01-02','mejora','verified','{"year":2025}'),
      ('otra','{2.9.1}','2020-01-02','mejora','open','{"year":2025}'),
      ('demo','{2.11.1}','2020-01-02','mejora','open','{"year":2024}');
    INSERT INTO sst.self_assessments VALUES(1,'demo',2025),(2,'demo',2024);
    INSERT INTO sst.standards_catalog VALUES(1,'2.3.1'),(2,'2.4.1'),(3,'2.5.1');
    INSERT INTO sst.self_assessment_items VALUES(1,'demo',1,true,'pending'),(1,'demo',2,true,'partial'),(1,'demo',3,false,'pending'),(2,'demo',2,true,'pending');
    INSERT INTO sst.annual_reviews VALUES ('demo',2025,'legal',1,1,'{"verified":true}'),('demo',2025,'legal',1,2,'{"scope":"pending","verified":true}'),('otra',2025,'legal',2,1,'{}');
    INSERT INTO sst.standard_records_annual VALUES ('demo',2025,'2.3.1','complete','{"initial_evaluation":{"evaluator_name":"Ana"}}'),('demo',2024,'2.4.1','complete','{}');
    INSERT INTO sst.standard_evidence VALUES (1,'demo','2.4.1',2025,NULL,NULL,'plan.pdf'),(2,'otra','2.6.1',2025,NULL,NULL,'otro.pdf');
    `);
    const result = await db.query(planningSql, ['demo', 2025, planningCodes]);
    expect(result.rows[0]).toEqual({
      total: 1,
      evaluated: 1,
      channels: ['SST'],
      providers: null,
      overdue_codes: ['2.10.1'],
      legal_total: 1,
      legal_checked: 0,
      records: { '2.3.1': complete({ evaluator_name: 'Ana' }) },
      files: ['2.4.1'],
    });
  } finally {
    await db.close();
  }
}, 30000);

it.each(['2.8.1', '2.9.1', '2.10.1', '2.11.1'])(
  'no acredita %s con acción vencida ni evidencia de texto aislada',
  (code) => {
    expect(status(code, { ...snapshot, overdue_codes: [code] })).toBe(
      'partial',
    );
    expect(status(code, { ...snapshot, files: [] })).toBe('partial');
  },
);
it('exige canal activo, decisión de compra y controles de cambio', () => {
  expect(status('2.8.1', { ...snapshot, channels: [] })).toBe('partial');
  for (const [code, key, value] of [
    ['2.9.1', 'decision', 'Pendiente'],
    ['2.9.1', 'request_date', '2024-01-01'],
    ['2.11.1', 'actions', ''],
    ['2.11.1', 'approval_status', 'Rechazado'],
  ] as const) {
    const s = structuredClone(snapshot);
    const rows = s.records![code]!.data as Array<{
      cells: Record<string, string>;
    }>;
    rows[0]!.cells[key] = value;
    expect(status(code, s)).toBe('partial');
  }
});
it('no intercambia expedientes ni acepta documentos faltantes, duplicados o vencidos', () => {
  const docs = snapshot.providers as Record<string, unknown>[];
  const doc = docs[0]!;
  for (const change of [
    { document_number: 'C-2' },
    { provider_legal_name: 'Otra' },
    { legal_status: 'Rechazado' },
    { legal_documents: [] },
    { social_security_path: '' },
    { work_plan_path: '' },
    {
      provider_type: 'Proveedor',
      product_registration_required: true,
      product_registration_entity: 'Entidad',
      product_registration_path: 'reg.pdf',
      product_registration_number: '123',
      product_registration_valid_until: '2025-01-01',
    },
  ]) {
    expect(
      status('2.10.1', { ...snapshot, providers: [{ ...doc, ...change }] }),
    ).toBe('partial');
  }
  expect(status('2.10.1', { ...snapshot, providers: [doc, doc] })).toBe(
    'partial',
  );
});
