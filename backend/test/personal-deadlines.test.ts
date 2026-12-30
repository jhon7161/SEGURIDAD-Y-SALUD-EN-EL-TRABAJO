import { describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { deadlinesSql } from '../src/modules/tenant/sst/personal-deadlines.js';

const tenantId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const user1 = '11111111-1111-4111-8111-111111111111';
const user2 = '22222222-2222-4222-8222-222222222222';
const ghostUser = '33333333-3333-4333-8333-333333333333';
const empNoAccount = '44444444-4444-4444-8444-444444444444';
const empUser1 = '55555555-5555-4555-8555-555555555555';

describe('entrega de tareas a responsables sin cuenta', () => {
  it('delega al rol SST las tareas sin cuenta y conserva las personales', async () => {
    const db = new PGlite();
    await db.exec(`
      CREATE SCHEMA sst;
      CREATE SCHEMA hr;
      CREATE SCHEMA core;
      CREATE SCHEMA app;
      CREATE FUNCTION app.has_tenant_wide_access() RETURNS boolean
        LANGUAGE sql AS $$ SELECT true $$;
      CREATE FUNCTION app.is_site_accessible(uuid) RETURNS boolean
        LANGUAGE sql AS $$ SELECT true $$;
      CREATE FUNCTION app.has_permission(permission text) RETURNS boolean
        LANGUAGE sql AS $$
          SELECT permission = 'sst.manage'
             AND coalesce(current_setting('test.manager', true), '') = 'yes'
        $$;
      CREATE TABLE hr.employees (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        user_id uuid,
        deleted_at timestamptz,
        employment_status text
      );
      CREATE TABLE core.memberships (
        user_id uuid,
        tenant_id uuid,
        status text,
        deleted_at timestamptz
      );
      CREATE TABLE sst.management_records (
        id uuid PRIMARY KEY,
        tenant_id uuid NOT NULL,
        record_type text,
        title text,
        metadata jsonb,
        start_date date,
        due_date date,
        created_at timestamptz DEFAULT now(),
        status text,
        deleted_at timestamptz,
        site_id uuid,
        responsible_user_id uuid,
        responsible_employee_id uuid
      );
      CREATE TABLE sst.cycles (
        tenant_id uuid,
        year int,
        status text,
        design jsonb
      );
    `);
    await db.query(
      `INSERT INTO core.memberships (user_id, tenant_id, status)
       VALUES ($1, $3, 'active'), ($2, $3, 'active')`,
      [user1, user2, tenantId],
    );
    await db.query(
      `INSERT INTO hr.employees (id, tenant_id, user_id, employment_status)
       VALUES ($1, $3, NULL, 'active'), ($2, $3, $4, 'active')`,
      [empNoAccount, empUser1, tenantId, user1],
    );
    const todayParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
    })
      .format(new Date())
      .split('-')
      .map(Number);
    const year = todayParts[0]!;
    const month = todayParts[1]!;
    await db.query(
      `INSERT INTO sst.management_records (
         id, tenant_id, record_type, title, metadata, due_date, status,
         responsible_user_id, responsible_employee_id
       ) VALUES
       ('10000000-0000-4000-8000-000000000001', $1, 'mejora', 'Personal usuario 1', '{}', (now() AT TIME ZONE 'America/Bogota')::date + 5, 'planned', $2, NULL),
       ('10000000-0000-4000-8000-000000000002', $1, 'mejora', 'Colaborador sin cuenta', '{}', (now() AT TIME ZONE 'America/Bogota')::date + 5, 'planned', NULL, $3),
       ('10000000-0000-4000-8000-000000000003', $1, 'mejora', 'Colaborador con usuario 1', '{}', (now() AT TIME ZONE 'America/Bogota')::date + 5, 'planned', NULL, $4),
       ('10000000-0000-4000-8000-000000000004', $1, 'mejora', 'Usuario sin membresía activa', '{}', (now() AT TIME ZONE 'America/Bogota')::date + 5, 'planned', $5, NULL)`,
      [tenantId, user1, empNoAccount, empUser1, ghostUser],
    );
    await db.query(
      `INSERT INTO sst.cycles (tenant_id, year, status, design)
       VALUES ($1, $2, 'active', $3::jsonb)`,
      [
        tenantId,
        year,
        JSON.stringify({
          plan: [
            {
              id: 'plan-sin-aviso',
              activity: 'Actividad sin aviso personal',
              months: [month],
              status: 'planned',
            },
            {
              id: 'plan-usuario-1',
              activity: 'Actividad con aviso al usuario 1',
              months: [month],
              status: 'planned',
              notify_user_id: user1,
            },
          ],
          training: [
            {
              id: 'training-sin-aviso',
              topic: 'Capacitación sin aviso personal',
              months: [month],
              status: 'planned',
            },
          ],
        }),
      ],
    );

    await db.exec("SELECT set_config('test.manager', 'yes', false)");
    const managerRows = (
      await db.query<{ id: string }>(deadlinesSql, [tenantId, user2])
    ).rows.map((row) => row.id);
    expect(managerRows.sort()).toEqual(
      [
        '10000000-0000-4000-8000-000000000002',
        '10000000-0000-4000-8000-000000000004',
        'plan-sin-aviso',
        'training-sin-aviso',
      ].sort(),
    );

    await db.exec("SELECT set_config('test.manager', 'no', false)");
    const userRows = (
      await db.query<{ id: string }>(deadlinesSql, [tenantId, user1])
    ).rows.map((row) => row.id);
    expect(userRows.sort()).toEqual(
      [
        '10000000-0000-4000-8000-000000000001',
        '10000000-0000-4000-8000-000000000003',
        'plan-usuario-1',
      ].sort(),
    );

    await db.close();
  }, 30_000);
});
