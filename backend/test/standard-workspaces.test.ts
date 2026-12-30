import { describe, expect, it } from 'vitest';
import {
  overrideStandardSchema,
  saveStandardRecordSchema,
} from '../src/modules/tenant/sst/workspace-schemas.js';
import { STANDARD_DEFINITIONS } from '../src/modules/tenant/sst/standard-definitions.generated.js';
import {
  saveStandardRecord,
  saveStandardRecordWithClient,
} from '../src/modules/tenant/sst/workspace-service.js';
import { createFakePool, ok } from './helpers/fake-db.js';

const actor = {
  tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  userId: '99999999-9999-4999-8999-999999999999',
  requestId: 'request-test',
};
const record = {
  id: '11111111-1111-4111-8111-111111111111',
  payload: {
    assignment_id: 'assignment-test',
    full_name: 'Diana Prueba',
    license: { number: 'LIC-1', valid: true },
  },
  status: 'in_progress' as const,
  summary: 'Responsable del SG-SST: Diana Prueba',
  responsible_employee_id: null,
  responsible_user_id: null,
  due_date: '2026-01-01',
  manual_override: false,
};
function recordDatabase(
  options: { empty?: boolean; manualOverride?: boolean; code?: string } = {},
) {
  let stored = options.empty
    ? null
    : { ...record, manual_override: options.manualOverride ?? false };
  const history: unknown[][] = [];
  const fake = createFakePool((sql, params) => {
    if (sql.includes('FROM sst.standard_workspace_definitions'))
      return ok([
        {
          code: options.code ?? '1.1.1',
          required_fields: [],
          field_schema: [],
        },
      ]);
    if (sql.includes('FROM sst.standard_records'))
      return ok(stored ? [stored] : []);
    if (sql.includes('FROM hr.employees'))
      return ok([
        {
          id: '22222222-2222-4222-8222-222222222222',
          user_id: '33333333-3333-4333-8333-333333333333',
        },
      ]);
    if (sql.includes('FROM core.memberships')) return ok([{ exists: 1 }]);
    if (sql.includes('INSERT INTO sst.standard_records')) {
      stored = {
        ...record,
        status: params?.[2] as typeof record.status,
        payload: JSON.parse(params?.[3] as string),
        summary: params?.[4] as string,
        responsible_user_id: params?.[5] as null,
        responsible_employee_id: params?.[6] as null,
        due_date: params?.[7] as string,
      };
      return ok([{ id: record.id }]);
    }
    if (sql.includes('INSERT INTO sst.standard_record_history'))
      history.push(params!);
    if (sql.includes('FROM sst.standard_record_history'))
      return ok(
        history.map((params, index) => ({
          id: String(index),
          status: params[3],
          payload: JSON.parse(params[4] as string),
          summary: params[5],
        })),
      );
    return ok();
  });
  return { ...fake, history };
}

describe('guardados del responsable SG-SST', () => {
  it('tres guardados idénticos no escriben ni añaden revisiones aunque cambie el orden de claves', async () => {
    const fake = recordDatabase();
    const client = await fake.pool.connect();
    for (let attempt = 0; attempt < 3; attempt++) {
      const result = await saveStandardRecordWithClient(
        client,
        actor,
        '1.1.1',
        {
          ...record,
          payload: {
            license: { valid: true, number: 'LIC-1' },
            full_name: 'Diana Prueba',
            assignment_id: 'assignment-test',
          },
        },
        2026,
      );
      expect(result.record?.payload).toEqual(record.payload);
    }
    expect(fake.history).toHaveLength(0);
    expect(
      fake.queries.some((query) => /INSERT INTO|UPDATE sst\./.test(query.sql)),
    ).toBe(false);
    const lockIndex = fake.queries.findIndex((query) =>
      query.sql.includes('pg_advisory_xact_lock'),
    );
    const readIndex = fake.queries.findIndex((query) =>
      query.sql.includes('FROM sst.standard_records'),
    );
    expect(lockIndex).toBeGreaterThanOrEqual(0);
    expect(lockIndex).toBeLessThan(readIndex);
    client.release();
  });
  it('guarda una nueva designación una sola vez ante tres envíos iguales', async () => {
    const fake = recordDatabase({ empty: true });
    const client = await fake.pool.connect();
    for (let attempt = 0; attempt < 3; attempt++)
      await saveStandardRecordWithClient(client, actor, '1.1.1', record, 2026);
    expect(fake.history).toHaveLength(1);
    client.release();
  });
  it.each([
    {
      payload: { ...record.payload, license: { number: 'LIC-2', valid: true } },
    },
    { status: 'complete' as const },
    { summary: 'Documentación actualizada' },
    { responsible_employee_id: '22222222-2222-4222-8222-222222222222' },
    { responsible_user_id: '22222222-2222-4222-8222-222222222222' },
    { due_date: '2026-02-01' },
  ])('conserva una revisión si hay un cambio real: %j', async (patch) => {
    const fake = recordDatabase();
    const client = await fake.pool.connect();
    await saveStandardRecordWithClient(
      client,
      actor,
      '1.1.1',
      { ...record, ...patch },
      2026,
    );
    expect(fake.history).toHaveLength(1);
    client.release();
  });
  it('resuelve la identidad al guardar identificadores parciales del responsable', async () => {
    const fake = recordDatabase();
    const client = await fake.pool.connect();
    await saveStandardRecordWithClient(
      client,
      actor,
      '1.1.2',
      {
        payload: {},
        responsible_employee_id: '22222222-2222-4222-8222-222222222222',
      },
      2026,
    );
    const inserted = fake.queries.find((query) =>
      query.sql.includes('INSERT INTO sst.standard_records'),
    )!;
    expect(inserted.params?.[5]).toBe('33333333-3333-4333-8333-333333333333');
    expect(inserted.params?.[6]).toBe('22222222-2222-4222-8222-222222222222');
    client.release();
  });
  it('no pierde el retiro al limpiar los datos del responsable', async () => {
    const fake = recordDatabase();
    const client = await fake.pool.connect();
    const result = await saveStandardRecordWithClient(
      client,
      actor,
      '1.1.1',
      {
        payload: {},
        status: 'draft',
        summary: 'Sin responsable vigente del SG-SST',
        responsible_employee_id: null,
        responsible_user_id: null,
        due_date: null,
      },
      2026,
    );
    expect(result.record?.payload).toEqual({});
    expect(fake.history).toHaveLength(1);
    client.release();
  });
  it('no omite una revocación de ajuste manual', async () => {
    const fake = recordDatabase({ manualOverride: true });
    const client = await fake.pool.connect();
    await saveStandardRecordWithClient(client, actor, '1.1.1', record, 2026);
    expect(fake.history).toHaveLength(1);
    client.release();
  });
  it('rechaza sustituir al responsable desde el endpoint genérico de registros', async () => {
    const fake = recordDatabase();
    await expect(
      saveStandardRecord(fake.pool, actor, '1.1.1', record, 2026),
    ).rejects.toThrow('acciones de designación');
    expect(fake.queries).toHaveLength(0);
  });
  it('conserva el comportamiento de los otros estándares', async () => {
    const fake = recordDatabase({ code: '1.1.2' });
    const client = await fake.pool.connect();
    await saveStandardRecordWithClient(client, actor, '1.1.2', record, 2026);
    expect(fake.history).toHaveLength(1);
    expect(
      fake.queries.some((query) => query.sql.includes('pg_advisory_xact_lock')),
    ).toBe(false);
    client.release();
  });
});

describe('componentes dedicados de estándares SST', () => {
  it('define exactamente 60 componentes con códigos y llaves únicas', () => {
    expect(STANDARD_DEFINITIONS).toHaveLength(60);
    expect(new Set(STANDARD_DEFINITIONS.map((item) => item.code)).size).toBe(
      60,
    );
    expect(
      new Set(STANDARD_DEFINITIONS.map((item) => item.componentKey)).size,
    ).toBe(60);
  });

  it('solo los tres estándares de fase 1 usan componentes especiales', () => {
    expect(
      STANDARD_DEFINITIONS.filter(
        (item) => item.workspaceType !== 'record',
      ).map((item) => [item.code, item.workspaceType, item.componentKey]),
    ).toEqual([
      ['1.1.1', 'responsible', 'Standard111Responsible'],
      ['1.1.3', 'resources', 'Standard113Resources'],
      ['1.1.5', 'high_risk', 'Standard115HighRisk'],
    ]);
  });

  it('exige campos obligatorios en todos los componentes de registro', () => {
    for (const definition of STANDARD_DEFINITIONS) {
      if (definition.workspaceType !== 'record') continue;
      expect(definition.fields.length).toBeGreaterThan(0);
      expect(definition.requiredFields.length).toBeGreaterThan(0);
      expect(
        definition.requiredFields.every((key) =>
          definition.fields.some((field) => field.key === key),
        ),
      ).toBe(true);
    }
  });

  it('valida el guardado del registro y el ajuste manual justificado', () => {
    const record = saveStandardRecordSchema.parse({
      payload: { levels: 'Todos los niveles' },
      status: 'in_progress',
    });
    expect(record.payload).toEqual({ levels: 'Todos los niveles' });

    expect(
      overrideStandardSchema.safeParse({ status: 'partial', reason: 'corto' })
        .success,
    ).toBe(false);
    expect(
      overrideStandardSchema.safeParse({
        status: null,
        reason: 'Revocar el ajuste porque la evidencia ya fue validada.',
      }).success,
    ).toBe(true);
  });
});

describe('fichas y matrices flexibles sin campos escalares obligatorios', () => {
  it('no declara cumplimiento automático al guardar una ficha vacía', async () => {
    const fake = recordDatabase({empty:true,code:'5.1.2'});
    const result = await saveStandardRecord(fake.pool, actor, '5.1.2', {payload:{}}, 2026);
    expect(result.record?.status).toBe('draft');
    expect(result.effective_status).not.toBe('compliant');
  });

  it.each(['complete','verified'] as const)('rechaza el estado %s sin contenido y conserva el borrador', async status => {
    const fake = recordDatabase({empty:true,code:'5.1.2'});
    const payload = {
      responsible_name:'Responsable',matrix_columns:[{key:'a'}],
      matrix_rows:[{id:'row',cells:{a:'  ',b:null}}], matrix_summary:'0 filas',
    };
    await expect(saveStandardRecord(fake.pool,actor,'5.1.2',{payload:{},status},2026)).rejects.toThrow(/Diligencia/);
    await expect(saveStandardRecord(fake.pool,actor,'5.1.2',{payload,status},2026)).rejects.toThrow(/fila/);
    expect(fake.history).toHaveLength(0);
    await saveStandardRecord(fake.pool,actor,'5.1.2',{payload,status:'in_progress'},2026);
    expect(fake.history).toHaveLength(1);
  });

  it.each([0,false])('respeta el valor %s de una celda', async value => {
    const fake = recordDatabase({empty:true,code:'3.3.2'});
    const payload = { matrix_rows:[{id:'r',cells:{valor:value}}] };
    const saved = await saveStandardRecord(fake.pool,actor,'3.3.2',{payload,status:'complete'},2026);
    expect(saved.record?.status).toBe('complete');
  });

  it('permite custodia sin matriz al verificar la IPS, el contrato y las fechas', async () => {
    const fake = recordDatabase({empty:true,code:'3.1.5'});
    const save = (payload: Record<string,unknown>) =>
      saveStandardRecord(fake.pool,actor,'3.1.5',{payload,status:'complete'},2026);
    const registration = {
      matrix_rows:[],ips_name:'IPS Demo',contract_number:'1',contract_start_date:'2026-02-01',
      custodian:'Demo',agreement_date:'2026-02-01',storage_location:'Archivo',access_policy:'Restringido',
    };
    await expect(save({...registration,custodian:'  '})).rejects.toThrow(/custodia/);
    await expect(save({...registration,contract_end_date:'2026-01-01'})).rejects.toThrow(/anterior/);
    expect((await save(registration)).record?.status).toBe('complete');
  });
});
