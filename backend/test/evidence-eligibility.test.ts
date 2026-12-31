import { PGlite } from '@electric-sql/pglite';
import { expect, it, vi } from 'vitest';
import { createFakePool, ok } from './helpers/fake-db.js';
import { createStandardEvidenceSchema } from '../src/modules/tenant/sst/standards-schemas.js';
import { createStandardEvidence, deleteStandardEvidence, reviewEvidence } from '../src/modules/tenant/sst/standards-service.js';
import { loadEvidenceAggregates } from '../src/modules/tenant/sst/ecosystem-service.js';
import { evidenceBlockSql } from '../src/modules/tenant/sst/evidence-policy.js';

vi.mock('../src/modules/tenant/sst/evidence-storage.js', () => ({
  checkEvidenceObject: vi.fn().mockResolvedValue({bytes: 100}),
}));

const file = {standard_code:'5.1.2',file_path:'demo/brigada.pdf',title:'Brigada',signed_date:'2025-12-01',year:2026};

it('rechaza vigencias inválidas y vencimientos anteriores a la firma', () => {
  expect(createStandardEvidenceSchema.safeParse({...file,year:0}).success).toBe(false);
  expect(createStandardEvidenceSchema.safeParse({...file,expires_at:'2025-11-30'}).success).toBe(false);
  expect(createStandardEvidenceSchema.parse(file).year).toBe(2026);
});

it('solo acredita archivos válidos de la empresa y vigencia correctas y protege el cierre', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE SCHEMA sst;
      CREATE SCHEMA app;
      CREATE FUNCTION app.sst_evidence_object_present(uuid) RETURNS boolean LANGUAGE sql AS 'SELECT true';
      CREATE TABLE sst.cycles(tenant_id text,year int,status text);
      CREATE TABLE sst.self_assessments(tenant_id text,year int,status text);
      INSERT INTO sst.cycles VALUES ('demo',2026,'active'),('demo',2025,'closed');
      CREATE TABLE sst.standard_evidence(id uuid DEFAULT gen_random_uuid(),tenant_id text,standard_code text,title text,
        entity_name text,file_path text,file_name text,mime_type text,signed_date date,expires_at date,notes text,
        uploaded_by text,year int,retention_until date,related_standard_codes text[],source_type text,source_id uuid,
        created_at timestamptz DEFAULT now(),updated_at timestamptz,deleted_at timestamptz);
      CREATE TABLE sst.management_records(id uuid DEFAULT gen_random_uuid(),tenant_id text,record_type text,
        title text,standard_codes text[],progress int,responsible_user_id text,created_by text,status text,metadata jsonb,created_at timestamptz DEFAULT now(),deleted_at timestamptz);`);
    const actor = {tenantId:'demo',userId:'admin',requestId:'test'};
    const {pool} = createFakePool(async (sql, params) => {
      if (sql.includes('user_id') && !sql.includes('sst.')) return ok([{user_id:'admin'}]);
      if (sql.includes('FROM sst.standards_catalog')) return ok([{value:1}]);
      if (sql.includes('sst.')) {
        const result = await db.query<Record<string,unknown>>(sql,params);
        return {...ok(result.rows), rowCount: result.affectedRows || result.rows.length};
      }
      return ok();
    });
    const client = await pool.connect();
    const counts = async () => (await loadEvidenceAggregates(client,'demo',2026)).get('5.1.2');
    const reason = async (id:string) => (await db.query<{reason:string|null}>(
      `SELECT ${evidenceBlockSql} AS reason FROM sst.standard_evidence e WHERE id=$1`,[id])).rows[0]?.reason;
    const create = async () => (await createStandardEvidence(pool,actor,file)).id;
    const first = await create();
    const second = await create();
    await createStandardEvidence(pool,{...actor,tenantId:'other'},file);
    const next = await createStandardEvidence(pool,actor,{...file,year:2027});
    expect(await counts()).toMatchObject({total_count:2,valid_count:2});
    await db.query(`INSERT INTO sst.management_records(tenant_id,record_type,status,metadata)
      SELECT 'demo','archivo',status,jsonb_build_object('source','document_review','standard','5.1.2',
        'code','BR','version',version,'evidence_id',evidence_id)
      FROM (VALUES ($1::text,'verified',1),($2::text,'in_progress',2)) v(evidence_id,status,version)`,[first,second]);
    expect(await reason(second)).toBe('pending');
    expect(await counts()).toMatchObject({valid_count:1});
    await db.exec("INSERT INTO sst.self_assessments VALUES ('demo',2026,'finalized')");
    await expect(create()).rejects.toMatchObject({code:'self_assessment_finalized'});
    await expect(deleteStandardEvidence(pool,actor,first)).rejects.toMatchObject({code:'self_assessment_finalized'});
    await expect(reviewEvidence(pool,actor,second,{decision:'submit',code:'BR'}))
      .rejects.toMatchObject({code:'self_assessment_finalized'});
    await reviewEvidence(pool,actor,next.id,{decision:'submit',code:'BR'});
    await db.exec("UPDATE sst.self_assessments SET status='draft'");
    expect(await reason(next.id)).toBe('pending');
    await db.query("UPDATE sst.management_records SET status='cancelled' WHERE metadata->>'evidence_id'=$1",[second]);
    expect(await reason(second)).toBe('returned');
    expect(await reason(first)).toBeNull();
    await db.exec("UPDATE sst.management_records SET status='verified'");
    expect(await reason(first)).toBe('superseded');
    expect(await counts()).toMatchObject({valid_count:1});
    await db.query("UPDATE sst.standard_evidence SET signed_date=current_date+3 WHERE id=$1",[second]);
    expect(await reason(second)).toBe('future');
    expect(await reason(first)).toBeNull();
    await db.query("UPDATE sst.standard_evidence SET signed_date=current_date-30,expires_at=current_date-3 WHERE id=$1",[second]);
    expect(await counts()).toMatchObject({valid_count:0,expired_count:1});
    const missing = await create();
    await db.query("UPDATE sst.standard_evidence SET file_path=' ' WHERE id=$1",[missing]);
    expect(await reason(missing)).toBe('missing_file');
    await deleteStandardEvidence(pool,actor,missing);
    expect(await counts()).toMatchObject({total_count:2});
    await db.exec("UPDATE sst.cycles SET status='closed' WHERE year=2026");
    await expect(create()).rejects.toThrow(/cerrada/);
    await expect(deleteStandardEvidence(pool,actor,first)).rejects.toThrow(/cerrada/);
    await expect(reviewEvidence(pool,actor,second,{decision:'return',note:'Revisar fecha'})).rejects.toThrow(/cerrada/);
  } finally {
    await db.close();
  }
},30000);
