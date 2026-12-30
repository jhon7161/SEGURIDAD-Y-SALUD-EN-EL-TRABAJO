import { readEppReconciliation } from '../src/modules/tenant/epp/reconciliation.js';
import { PGlite } from '@electric-sql/pglite';
import type { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  createPurchaseRequest,
  listEppDeliveries,
  updatePurchaseStatus,
  upsertEppBudget,
} from '../src/modules/tenant/epp/service.js';

// PostgreSQL en memoria. Se ejecuta el SQL del servicio sin cuentas ni empresas externas.
const db = new PGlite();
const actor = { tenantId: '1', userId: '1', requestId: 'test', employeeId: null };
const pool = {
  connect: async () => ({
    release() {},
    async query(sql: string, args: unknown[] = []) {
      const result = await db.query(sql, args);
      return { rows: result.rows, rowCount: result.rows.length || result.affectedRows };
    },
  }),
} as unknown as Pool;

beforeAll(async () => {
  await db.exec(`
    CREATE SCHEMA sst;
    CREATE SCHEMA core;
    CREATE SCHEMA hr;
    CREATE SCHEMA app;
    CREATE FUNCTION app.set_tenant_context(text,text,text) RETURNS void LANGUAGE sql AS 'SELECT 1';
    CREATE FUNCTION app.has_tenant_wide_access() RETURNS boolean LANGUAGE sql AS 'SELECT true';
    CREATE FUNCTION app.is_site_accessible(int) RETURNS boolean LANGUAGE sql AS 'SELECT true';
    CREATE TABLE sst.cycles(tenant_id int, year int, status text);
    INSERT INTO sst.cycles VALUES (1,2026,'closed'), (1,2027,'active'), (1,2025,'closing');
    CREATE TABLE sst.epp_budgets(id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
      tenant_id int, year int, category text, projected_amount numeric,
      executed_amount numeric DEFAULT 0, notes text, UNIQUE(tenant_id,year,category));
    INSERT INTO sst.epp_budgets (tenant_id,year,category,projected_amount)
      VALUES (1,2026,'epp',900), (2,2027,'epp',700);
    CREATE TABLE core.sites (id int, tenant_id int, deleted_at timestamptz, name text);
    INSERT INTO core.sites VALUES (1,1,null,'Norte'), (2,1,null,'Sur');
    CREATE TYPE sst.purchase_status AS ENUM ('solicitado','cotizado','aprobado','comprado','en_bodega','cancelado');
    CREATE TABLE sst.purchase_requests(id int, tenant_id int, status sst.purchase_status,
      total numeric, site_id int, budget_id uuid, year int, budget_applied_at timestamptz,
      approved_by int, notes text, updated_at timestamptz);
    INSERT INTO sst.purchase_requests(id,tenant_id,status,total,site_id,year)
      VALUES (5,1,'comprado',300,1,2027), (6,1,'comprado',200,1,2026);
    CREATE TABLE sst.purchase_request_items(request_id int, tenant_id int, epp_id int,
      quantity int, unit_cost numeric, received_quantity int);
    INSERT INTO sst.purchase_request_items VALUES (5,1,2,3,100,0), (6,1,2,2,100,0);
    CREATE TABLE sst.epp_inventory(id int, tenant_id int, site_id int, epp_id int, batch text,
      quantity_on_hand int, unit_cost numeric, last_movement_at timestamptz);
    INSERT INTO sst.epp_inventory VALUES (1,1,1,2,'GENERAL',0,100,null);
    CREATE TABLE sst.inventory_movements(tenant_id int, site_id int, epp_id int, movement_type text,
      quantity int, unit_cost numeric, reference_type text, reference_id int, created_by int, notes text);
    CREATE TABLE hr.employees(id int, first_name text, last_name text, document_number text, area_id int, position_id int);
    INSERT INTO hr.employees VALUES (1,'Persona','Demo','0001',2,1);
    CREATE TABLE core.areas(id int, name text);
    INSERT INTO core.areas VALUES (1,'Anterior'),(2,'Nueva');
    CREATE TABLE core.positions(id int, name text);
    INSERT INTO core.positions VALUES (1,'Prueba');
    CREATE TABLE sst.epp_deliveries(id int, employee_id int, tenant_id int, site_id int, area_id int,
      position_id int, delivered_at timestamptz, status text, device_id text, emo_acknowledged boolean,
      delivery_reason text, worker_accepted_at timestamptz, worker_acceptance_method text);
    CREATE TABLE sst.epp_receipts(delivery_id int,receipt_number text,receipt_hash text);
    CREATE TABLE sst.epp_delivery_items(delivery_id int,tenant_id int,epp_id int,quantity int,serial_number text);
    CREATE TABLE sst.epp_catalog(id int, tenant_id int, code text, name text, category text,
      is_special boolean, is_returnable boolean, requires_serial boolean, requires_inspection boolean, deleted_at timestamptz);
    INSERT INTO sst.epp_catalog(id,tenant_id,code,name) VALUES (2,1,'GU','Guantes');
    INSERT INTO sst.epp_deliveries(id,employee_id,tenant_id,site_id,area_id,position_id,delivered_at,status)
      SELECT i,1,1,1+i%2,1,1, CASE WHEN i<=5000 THEN '2026-02-12 12:00+00'::timestamptz
        ELSE '2027-02-12 12:00+00'::timestamptz END,'ok' FROM generate_series(1,10000) i;
  `);
}, 45000);
afterAll(async () => { await db.close(); });

describe('EPP por vigencia', () => {
  it('protege los presupuestos y compras al cerrar el año', async () => {
    for (const year of [2025, 2026]) {
      await expect(upsertEppBudget(pool, actor, year, 999)).rejects.toMatchObject({ statusCode: 409 });
      await expect(createPurchaseRequest(pool, actor, {
        year, items: [{ epp_id: '2', quantity: 1, unit_cost: 100 }],
      })).rejects.toMatchObject({ statusCode: 409 });
    }
    await expect(updatePurchaseStatus(pool, actor, '6', 'en_bodega')).rejects.toMatchObject({ statusCode: 409 });
    expect((await db.query('SELECT projected_amount::int AS n FROM sst.epp_budgets WHERE year=2026')).rows).toEqual([{ n: 900 }]);
  });

  it('no mueve stock sin presupuesto propio y carga una sola vez al reintentar', async () => {
    const receive = () => updatePurchaseStatus(pool, actor, '5', 'en_bodega');
    await expect(receive()).rejects.toMatchObject({ statusCode: 409 });
    expect((await db.query('SELECT status, budget_applied_at FROM sst.purchase_requests WHERE id=5')).rows)
      .toEqual([{ status: 'comprado', budget_applied_at: null }]);
    expect((await db.query('SELECT quantity_on_hand FROM sst.epp_inventory')).rows).toEqual([{ quantity_on_hand: 0 }]);
    await upsertEppBudget(pool, actor, 2027, 1000);
    await receive();
    await receive();
    const totals = await db.query(`SELECT tenant_id, executed_amount::int AS paid
      FROM sst.epp_budgets WHERE year=2027 ORDER BY tenant_id`);
    expect(totals.rows).toEqual([{ tenant_id: 1, paid: 300 }, { tenant_id: 2, paid: 0 }]);
    expect((await db.query('SELECT quantity_on_hand FROM sst.epp_inventory')).rows).toEqual([{ quantity_on_hand: 3 }]);
    expect((await db.query('SELECT count(*)::int AS n FROM sst.inventory_movements')).rows).toEqual([{ n: 1 }]);
  });

  it('filtra antes de paginar y conserva el área histórica del trabajador trasladado', async () => {
    for (const year of [2026, 2027]) {
      const seen = new Set<string>();
      for (let page = 1; page <= 25; page++) {
        const r = await listEppDeliveries(pool, actor, {
          year, areaId: '1', siteId: '2', month: 2, search: 'Persona', page, pageSize: 100,
        });
        expect(r.total).toBe(2500);
        expect(r.has_more).toBe(page < 25);
        expect(r.items.every(item => item.area_name === 'Anterior' && item.area_id === 1)).toBe(true);
        for (const item of r.items) seen.add(item.id);
      }
      expect(seen.size).toBe(2500);
    }
  }, 30000);
});

describe('conciliación anual sin modificar la contabilidad', () => {
  it('detecta la imputación histórica de 800 frente a 500 aunque no falten marcas', async () => {
    const client = await pool.connect();
    const read = () => readEppReconciliation(client, '3', 2026);
    try {
      await db.exec(`
        INSERT INTO sst.epp_budgets(tenant_id,year,category,projected_amount,executed_amount)
          VALUES(3,2026,'epp',900,500),(3,2027,'epp',700,200),(3,2026,'otra',700,100);
        INSERT INTO sst.purchase_requests(id,tenant_id,year,status,total,budget_id,budget_applied_at)
          SELECT n,3,2026,'en_bodega',amount,id,now()
            FROM sst.epp_budgets CROSS JOIN (VALUES (11,500),(12,300)) p(n,amount)
           WHERE tenant_id=3 AND year=2026 AND category='epp';
        INSERT INTO sst.purchase_requests(id,tenant_id,year,status,total)
          VALUES(13,3,2026,'cancelado',50),(14,3,2026,'en_bodega',0),(15,4,2026,'en_bodega',100);`);
      const mismatch = await read();
      expect(mismatch).toMatchObject({received:'800',marked:'800',executed:'500',difference:'300',pending:0,needs_review:true});
      expect(await read()).toEqual(mismatch);
      expect(await readEppReconciliation(client,'4',2026)).toMatchObject({received:'100',pending:1,needs_review:true});
      expect(await readEppReconciliation(client,'3',2027)).toMatchObject({difference:'-200',needs_review:true});
      await db.exec("UPDATE sst.epp_budgets SET executed_amount=800 WHERE tenant_id=3 AND category='epp' AND year=2026");
      expect(await read()).toMatchObject({difference:'0',needs_review:false});
      await db.exec("UPDATE sst.purchase_requests SET budget_id=NULL WHERE tenant_id=3 AND id=12");
      expect(await read()).toMatchObject({invalid_links:1,needs_review:true});
    } finally {
      client.release();
    }
  });
});
