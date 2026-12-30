import { PGlite } from '@electric-sql/pglite';
import { expect, it } from 'vitest';
import type { PoolClient } from 'pg';
import { syncAtelAbsence } from '../src/modules/tenant/sst/management-service.js';
import { validIncapacityLink } from '../src/modules/tenant/sst/indicator-service.js';
import {
  isPrevalentInYear,
  toAtelEvent,
} from '../src/modules/tenant/sst/accountability-service.js';

const actor = { tenantId: 'demo', userId: 'tester', requestId: 'test' };
const source = '00000000-0000-4000-8000-000000000001';
const record = {
  id: 'at',
  recordType: 'atel',
  employeeId: 'worker',
  metadata: { source_request_id: source, event_type: 'AT', lost_days: 2 },
  title: 'AT',
  startDate: '2026-12-31',
  siteId: null,
  evidencePath: null,
  evidenceName: null,
};

it('solo enlaza la novedad aprobada del trabajador y conserva el original al cancelar', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create schema hr;
create table hr.employee_requests(id uuid,tenant_id text,employee_id text,request_type text,incapacity_origin text,status text,start_date date,end_date date,sst_event_id text,updated_at timestamp,deleted_at timestamp);
insert into hr.employee_requests values('${source}','demo','worker','incapacidad','arl','approved','2026-12-31','2027-01-01');
create table shifts(absence_request_id uuid,tenant_id text,employee_id text,shift_date date);
insert into shifts values ('${source}','demo','worker','2026-12-31'),('${source}','demo','worker','2027-01-01'),('${source}','demo','worker','2027-01-02'),('${source}','demo','other','2027-01-01'),('${source}','other','worker','2027-01-01');`);
    const client = {
      query: async (sql: string, args: unknown[]) => {
        const r = await db.query(sql, args);
        return { ...r, rowCount: r.affectedRows };
      },
    } as unknown as PoolClient;
    const count = async () =>
      (
        await db.query(
          `SELECT * FROM shifts s JOIN hr.employee_requests er ON ${validIncapacityLink}`,
        )
      ).rows.length;
    expect(await count()).toBe(2);
    await expect(
      syncAtelAbsence(client, actor, { ...record, employeeId: 'other' }),
    ).rejects.toThrow(/novedad/);
    await syncAtelAbsence(client, actor, record);
    await syncAtelAbsence(client, actor, record);
    await expect(
      syncAtelAbsence(client, actor, { ...record, id: 'second' }),
    ).rejects.toThrow(/novedad/);
    await syncAtelAbsence(client, actor, { ...record, deleted: true });
    expect(
      (
        await db.query(
          'select sst_event_id,deleted_at from hr.employee_requests',
        )
      ).rows,
    ).toEqual([{ sst_event_id: null, deleted_at: null }]);
    await db.exec("update hr.employee_requests set status='pending'");
    expect(await count()).toBe(0);
    await expect(syncAtelAbsence(client, actor, record)).rejects.toThrow(
      /novedad/,
    );
    await db.exec(
      "update hr.employee_requests set status='approved',incapacity_origin='eps'",
    );
    await expect(syncAtelAbsence(client, actor, record)).rejects.toThrow(
      /novedad/,
    );
  } finally {
    await db.close();
  }
}, 30000);

it('rechaza incidentes con ausencias y días inválidos antes de modificar turnos', async () => {
  for (const metadata of [
    { event_type: 'Incidente', lost_days: 1 },
    { event_type: 'AT', lost_days: -1 },
    { event_type: 'EL', lost_days: 1.5 },
  ]) {
    await expect(
      syncAtelAbsence({} as PoolClient, actor, { ...record, metadata }),
    ).rejects.toThrow(/días/);
  }
});

it('respeta el cierre histórico y distingue una negación de una muerte', () => {
  const row = {
    id: 'x',
    title: 'AT',
    status: 'completed',
    start_date: '2024-05-01',
    created_at: '2024-05-02',
  };
  for (const severity of ['No mortal', 'Sin muerte', 'No fallecido', 'Leve'])
    expect(toAtelEvent({ ...row, metadata: { severity } })?.fatal).toBe(false);
  expect(toAtelEvent({ ...row, metadata: { severity: 'Mortal' } })?.fatal).toBe(
    true,
  );
  const el = toAtelEvent({
    ...row,
    metadata: {
      event_type: 'EL',
      closed_date: '2026-02-01',
      case_status: 'cerrado',
    },
  })!;
  expect(
    [2023, 2024, 2025, 2026, 2027].map((year) => isPrevalentInYear(el, year)),
  ).toEqual([false, true, true, true, false]);
});
