import { PGlite } from '@electric-sql/pglite';
import type { PoolClient } from 'pg';
import { it, expect } from 'vitest';
import { prepareAtelFollowUp as prepare } from '../src/modules/tenant/sst/atel-follow-up.js';

const tenant = 'demo';
const event = '08000000-0000-4000-8000-000000000001';
const risk = '08000000-0000-4000-8000-00000000000a';
const opening = {
  record_type: 'mejora',
  standard_codes: ['7.1.3', '7.1.4'],
  start_date: '2026-02-01',
  due_date: '2026-03-01',
  status: 'planned',
  metadata: {
    source: 'atel_follow_up',
    year: 2026,
    atel_event_id: event,
    risk_assessment_id: risk,
    responsible: 'Mantenimiento',
    baseline_revision: 99,
    residual_revision: 99,
  },
};
const closing = {
  ...opening,
  status: 'verified',
  evidence_path: 'demo/standards/e.pdf',
  metadata: {
    ...opening.metadata,
    effectiveness: 'Eficaz',
    follow_up: 'Se comprobó el control',
    residual_revision: 3,
  },
};

it('exige evidencia de la empresa, plazo, seguimiento y origen estable antes de consultar la matriz', async () => {
  const client = {} as PoolClient;
  for (const patch of [
    { due_date: '2025-12-31' },
    { standard_codes: ['7.1.4'] },
    { record_type: 'atel' },
    { metadata: { ...opening.metadata, responsible: ' ' } },
  ]) {
    await expect(
      prepare(client, tenant, { ...opening, ...patch }),
    ).rejects.toThrow();
  }
  await expect(prepare(client, tenant, closing)).rejects.toThrow(/abierta/);
  await expect(
    prepare(client, tenant, { ...closing, evidence_path: null }, opening),
  ).rejects.toThrow(/evidencia/);
  await expect(
    prepare(
      client,
      tenant,
      { ...closing, evidence_path: 'otra/standards/e.pdf' },
      opening,
    ),
  ).rejects.toThrow(/empresa/);
  await expect(
    prepare(
      client,
      tenant,
      { ...closing, metadata: { ...closing.metadata, follow_up: ' ' } },
      opening,
    ),
  ).rejects.toThrow(/seguimiento/);
  await expect(
    prepare(
      client,
      tenant,
      {
        ...closing,
        metadata: { ...closing.metadata, risk_assessment_id: event },
      },
      opening,
    ),
  ).rejects.toThrow(/origen/);
  await expect(
    prepare(client, tenant, { ...opening, metadata: {} }, opening),
  ).rejects.toThrow(/origen/);
  await expect(
    prepare(client, tenant, opening, { ...opening, status: 'cancelled' }),
  ).rejects.toThrow(/origen/);
});

it('vincula una investigación confirmada y una revisión posterior sin duplicar ni heredar cierres', async () => {
  const db = new PGlite();
  const client = db as unknown as PoolClient;
  try {
    await db.exec(`create schema sst;
 create table sst.management_records(id uuid,tenant_id text,site_id text,record_type text,status text,start_date date,metadata jsonb,deleted_at timestamp);
 create table sst.risk_assessments(id uuid,tenant_id text,site_id text,hazard_id text,task text,status text,evaluation_date date,deleted_at timestamp);
 create table sst.hazard_catalog(id text,name text);
 create table sst.cycles(tenant_id text,year int,status text);
 create table sst.gtc_evaluations(tenant_id text,assessment_id uuid,year int,revision int,data jsonb);
 insert into sst.cycles values('demo',2026,'active');
 insert into sst.hazard_catalog values('h','Ruido');
 insert into sst.risk_assessments values('${risk}','demo','s','h','Corte','activo','2025-01-01',null);
 insert into sst.management_records values('${event}','demo','s','atel','completed','2026-01-01',
 '{"event_type":"AT","causes":"Fuente sin aislamiento","actions":"Aislar","event_links":[{"key":"risk:${risk}","hazardId":"h","association":"Presunta"}]}',null);
 insert into sst.gtc_evaluations values
 ('demo','${risk}',2026,2,'{"controls":[{"id":"a"}],"nr":120,"level":"II"}'),
 ('otra','${risk}',2026,5,'{"controls":[{"id":"b"}],"nr":40}'),
 ('demo','${risk}',2025,7,'{"controls":[{"id":"b"}],"nr":30}');`);
    const draft = structuredClone(opening);
    await expect(prepare(client, tenant, draft)).rejects.toThrow(/confirmada/);
    await db.exec(
      `update sst.management_records set metadata=jsonb_set(metadata,'{event_links,0,association}','"Confirmada"')`,
    );
    await expect(prepare(client, 'otra', draft)).rejects.toThrow(/confirmada/);
    await expect(
      prepare(client, tenant, { ...draft, site_id: 'otra' }),
    ).rejects.toThrow(/sede/);
    await expect(
      prepare(client, tenant, { ...draft, start_date: '2025-02-01' }),
    ).rejects.toThrow(/vigencia/);
    await db.exec("update sst.cycles set status='closed'");
    await expect(prepare(client, tenant, draft)).rejects.toThrow(/ciclo/);
    await db.exec("update sst.cycles set status='active'");
    await prepare(client, tenant, draft);
    expect(draft).toMatchObject({
      site_id: 's',
      metadata: {
        baseline_revision: 2,
        baseline_nr: 120,
        hazard_name: 'Ruido',
        risk_task: 'Corte',
        residual_revision: null,
      },
    });
    await db.query(
      "insert into sst.management_records(tenant_id,record_type,status,metadata) values('demo','mejora','planned',$1::jsonb)",
      [JSON.stringify(draft.metadata)],
    );
    await expect(
      prepare(client, tenant, {
        ...opening,
        metadata: {
          ...opening.metadata,
          risk_assessment_id: risk.toUpperCase(),
        },
      }),
    ).rejects.toThrow(/Ya existe/);
    await expect(prepare(client, tenant, closing, draft)).rejects.toThrow(
      /residual/,
    );
    await db.exec(
      `insert into sst.gtc_evaluations values('demo','${risk}',2026,3,'{"controls":[],"nr":40,"level":"III"}')`,
    );
    await expect(prepare(client, tenant, closing, draft)).rejects.toThrow(
      /residual/,
    );
    await db.exec(
      `update sst.gtc_evaluations set data=jsonb_set(data,'{controls}','[{"id":"a"}]') where revision=3`,
    );
    await expect(
      prepare(
        client,
        tenant,
        { ...closing, metadata: { ...closing.metadata, residual_revision: 2 } },
        draft,
      ),
    ).rejects.toThrow(/última/);
    const result = structuredClone(closing);
    await prepare(client, tenant, result, draft);
    expect(result.metadata).toMatchObject({
      baseline_revision: 2,
      baseline_nr: 120,
      residual_revision: 3,
      residual_nr: 40,
      residual_level: 'III',
    });
  } finally {
    await db.close();
  }
}, 30000);
