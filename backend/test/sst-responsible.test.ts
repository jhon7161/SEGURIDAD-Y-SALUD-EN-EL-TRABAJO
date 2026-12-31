import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakePool, ok } from './helpers/fake-db.js';
import {
  createResponsibility,
  deleteResponsibility,
  updateResponsibility,
} from '../src/modules/tenant/sst/standards-service.js';
import {
  createResponsibilitySchema,
  sstDesignationSchema,
  sstRetirementSchema,
} from '../src/modules/tenant/sst/standards-schemas.js';
import { assertResponsibilityIdentity } from '../src/modules/tenant/sst/responsible-service.js';
import { saveStandardRecordWithClient } from '../src/modules/tenant/sst/workspace-service.js';
import { loadAutoEvidence } from '../src/modules/tenant/sst/auto-evidence.js';

vi.mock('../src/modules/tenant/sst/workspace-service.js', () => ({
  saveStandardRecordWithClient: vi.fn(async () => ({})),
}));
const actor = {
  tenantId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  userId: '99999999-9999-4999-8999-999999999999',
  requestId: 'request-test',
};
const id = '11111111-1111-4111-8111-111111111111';
const row = {
  id,
  audience: 'sst_responsible',
  standard_code: null,
  employee_id: null,
  user_id: null,
  position_id: null,
  responsibility: 'Responsable del SG-SST: Diana Prueba.',
  evidence_path: 'old.pdf',
  signed_date: '2026-01-01',
  status: 'active',
};
const designation = sstDesignationSchema.parse({
  year: 2026,
  full_name: 'Camila Prueba',
  document_number: 'TEST-2',
  position_name: 'SST',
  license_number: 'LIC-2',
  license_expires_at: '2099-12-31',
  license_file_path: 'license.pdf',
  course_date: '2025-01-01',
  course_expires_at: '2099-12-31',
  course_file_path: 'course.pdf',
  notes: '',
});
const retirement = {
  year: 2026,
  end_date: '2026-11-14',
  reason: 'Renuncia' as const,
  notes: 'Retiro voluntario',
};
function database(
  options: {
    finalized?: boolean;
    current?: boolean;
    inactive?: boolean;
    audience?: string;
    endFailure?: boolean;
  } = {},
) {
  return createFakePool((sql) => {
    if (sql.includes('FROM sst.self_assessments'))
      return ok(options.finalized ? [{ id: 'finalized' }] : []);
    if (sql.includes('SELECT id FROM sst.responsibility_assignments'))
      return ok(options.current ? [{ id }] : []);
    if (sql.includes('SELECT id, standard_code'))
      return ok([
        {
          ...row,
          audience: options.audience ?? row.audience,
          status: options.inactive ? 'inactive' : 'active',
        },
      ]);
    if (
      sql.includes(
        'SELECT full_name, document_number FROM sst.sst_responsibles',
      )
    )
      return ok([{ full_name: 'Diana Prueba', document_number: 'TEST-1' }]);
    if (sql.includes('FOR UPDATE OF r'))
      return ok([
        {
          ...row,
          full_name: 'Diana Prueba',
          document_number: 'TEST-1',
          position_name: 'SST',
          payload: {
            full_name: 'Diana Prueba',
            license_number: 'LIC-1',
            course_date: '2025-06-01',
          },
        },
      ]);
    if (sql.includes('INSERT INTO sst.responsibility_assignments'))
      return ok([{ id }]);
    if (options.endFailure && sql.includes('INSERT INTO sst.sst_responsibles'))
      throw new Error('storage failure');
    return ok();
  });
}
beforeEach(() => vi.mocked(saveStandardRecordWithClient).mockClear());

describe('responsable SG-SST', () => {
  it('mantiene la licencia vigente hasta la medianoche de Colombia', async () => {
    const input = createResponsibilitySchema.parse({
      audience: 'sst_responsible', responsibility: 'Nueva designación',
      evidence_path: 'act.pdf', signed_date: '2026-11-14',
      designation: { ...designation, license_expires_at: '2026-12-31' },
    });
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date('2027-01-01T04:59:59.999Z'));
      await createResponsibility(database().pool, actor, input);
      vi.setSystemTime(new Date('2027-01-01T05:00:00.000Z'));
      await expect(createResponsibility(database().pool, actor, input))
        .rejects.toThrow('La licencia SST está vencida');
    } finally {
      vi.useRealTimers();
    }
  });

  it('guarda usuario y colaborador resueltos de una misma persona', async () => {
    const employeeId = '11111111-1111-4111-8111-111111111111';
    const userId = '22222222-2222-4222-8222-222222222222';
    const fake = createFakePool((sql) => {
      if (sql.includes('FROM hr.employees')) return ok([{ user_id: userId }]);
      if (sql.includes('FROM core.memberships')) return ok([{ exists: 1 }]);
      if (sql.includes('INSERT INTO sst.responsibility_assignments')) {
        return ok([{ id }]);
      }
      return ok();
    });
    await createResponsibility(fake.pool, actor, {
      audience: 'manager',
      employee_id: employeeId,
      responsibility: 'Coordinar el SG-SST de la sede.',
    });
    const inserted = fake.queries.find((query) =>
      query.sql.includes('INSERT INTO sst.responsibility_assignments'),
    )!;
    expect(inserted.params?.[3]).toBe(userId);
    expect(inserted.params?.[4]).toBe(employeeId);
  });

  it('rechaza usuario y colaborador que no son la misma persona', async () => {
    const fake = createFakePool((sql) =>
      sql.includes('SELECT user_id FROM hr.employees')
        ? ok([{ user_id: '22222222-2222-4222-8222-222222222222' }])
        : ok(),
    );
    const client = await fake.pool.connect();
    await expect(
      assertResponsibilityIdentity(
        client,
        actor.tenantId,
        '11111111-1111-4111-8111-111111111111',
        '33333333-3333-4333-8333-333333333333',
      ),
    ).rejects.toThrow('misma persona');
  });

  it('retira por renuncia, conserva fechas y limpia el registro en una transacción', async () => {
    const fake = database();
    await updateResponsibility(fake.pool, actor, id, { retirement });
    const stored = fake.queries.find((query) =>
      query.sql.includes('INSERT INTO sst.sst_responsibles'),
    )!;
    expect(stored.params?.slice(7, 11)).toEqual([
      '2026-01-01',
      '2026-11-14',
      'Renuncia',
      'Retiro voluntario',
    ]);
    const update = fake.queries.find((query) =>
      query.sql.includes('SET standard_code = $2'),
    )!;
    expect(update.params?.[9]).toBe('inactive');
    expect(update.params?.[10]).toBe(actor.tenantId);
    expect(saveStandardRecordWithClient).toHaveBeenCalledWith(
      expect.anything(),
      actor,
      '1.1.1',
      expect.objectContaining({
        payload: {},
        status: 'draft',
        responsible_employee_id: null,
        responsible_user_id: null,
        due_date: null,
      }),
      2026,
    );
    expect(fake.queries.at(-1)?.sql).toBe('COMMIT');
    expect(
      fake.queries.some((query) => query.sql.includes('deleted_at = now()')),
    ).toBe(false);
  });
  it('rechaza retiro anterior al inicio y revierte todos los cambios', async () => {
    const fake = database();
    await expect(
      updateResponsibility(fake.pool, actor, id, {
        retirement: { ...retirement, end_date: '2025-12-31' },
      }),
    ).rejects.toThrow('anterior');
    expect(fake.queries.at(-1)?.sql).toBe('ROLLBACK');
    expect(saveStandardRecordWithClient).not.toHaveBeenCalled();
  });
  it('rechaza una designación sobre otra vigente', async () => {
    const fake = database({ current: true });
    await expect(
      createResponsibility(fake.pool, actor, {
        audience: 'sst_responsible',
        responsibility: 'Nueva designación',
        signed_date: '2026-11-14',
        designation,
      }),
    ).rejects.toThrow('Retira');
    expect(
      fake.queries.some((query) => query.sql.includes('INSERT INTO')),
    ).toBe(false);
  });
  it.each([undefined, 'active'] as const)(
    'rechaza creación genérica con responsable vigente y status %s',
    async (status) => {
      const fake = database({ current: true });
      await expect(
        createResponsibility(fake.pool, actor, {
          audience: 'sst_responsible',
          responsibility: 'Otro responsable',
          status,
        }),
      ).rejects.toMatchObject({ statusCode: 409 });
      expect(
        fake.queries.some((query) =>
          /INSERT INTO|UPDATE sst\./.test(query.sql),
        ),
      ).toBe(false);
      expect(fake.queries.at(-1)?.sql).toBe('ROLLBACK');
    },
  );
  it('impide convertir otra asignación en SST si ya hay un responsable vigente', async () => {
    const fake = database({ current: true, audience: 'other' });
    await expect(
      updateResponsibility(fake.pool, actor, id, {
        audience: 'sst_responsible',
      }),
    ).rejects.toThrow('Retira');
    expect(
      fake.queries.some((query) => query.sql.includes('UPDATE sst.')),
    ).toBe(false);
  });
  it.each([
    { employee_id: '22222222-2222-4222-8222-222222222222' },
    { user_id: '22222222-2222-4222-8222-222222222222' },
    { audience: 'other' as const },
  ])(
    'impide sustituir la persona mediante un PATCH genérico: %j',
    async (input) => {
      const fake = database();
      await expect(
        updateResponsibility(fake.pool, actor, id, input),
      ).rejects.toThrow('cambiar de persona');
      expect(
        fake.queries.some((query) => query.sql.includes('UPDATE sst.')),
      ).toBe(false);
    },
  );
  it('exige un retiro explícito para cerrar una asignación vigente', async () => {
    const fake = database();
    await expect(
      updateResponsibility(fake.pool, actor, id, { status: 'inactive' }),
    ).rejects.toThrow('acción de retiro');
    expect(
      fake.queries.some((query) => query.sql.includes('UPDATE sst.')),
    ).toBe(false);
  });
  it('impide sustituir la identidad externa desde la documentación', async () => {
    const fake = database();
    await expect(
      updateResponsibility(fake.pool, actor, id, { designation }),
    ).rejects.toThrow('cambiar de persona');
    expect(saveStandardRecordWithClient).not.toHaveBeenCalled();
  });
  it('conserva la edición documental de la misma persona sin cerrar períodos', async () => {
    const fake = database({ current: true });
    await updateResponsibility(fake.pool, actor, id, {
      designation: {
        ...designation,
        full_name: 'Diana Prueba',
        document_number: 'TEST-1',
        license_number: 'LIC-2',
      },
    });
    expect(saveStandardRecordWithClient).toHaveBeenCalled();
    expect(
      fake.queries.some((query) => query.sql.includes('is_current = false')),
    ).toBe(false);
    expect(
      fake.queries.some((query) =>
        query.sql.includes("SET status = 'inactive'"),
      ),
    ).toBe(false);
    expect(fake.queries.at(-1)?.sql).toBe('COMMIT');
  });
  it('designa una persona externa con identidad y documentos propios', async () => {
    const fake = database();
    await createResponsibility(
      fake.pool,
      actor,
      createResponsibilitySchema.parse({
        audience: 'sst_responsible',
        responsibility: 'Nueva designación',
        evidence_path: 'act.pdf',
        signed_date: '2026-11-14',
        designation,
      }),
    );
    const stored = fake.queries.find((query) =>
      query.sql.includes('INSERT INTO sst.sst_responsibles'),
    )!;
    expect(stored.params?.[4]).toBe('Camila Prueba');
    expect(saveStandardRecordWithClient).toHaveBeenCalledWith(
      expect.anything(),
      actor,
      '1.1.1',
      expect.objectContaining({
        payload: expect.objectContaining({
          full_name: 'Camila Prueba',
          act_file_path: 'act.pdf',
          license_file_path: 'license.pdf',
        }),
        status: 'complete',
      }),
      2026,
    );
    expect(
      fake.queries.some((query) => query.sql.includes('pg_advisory_xact_lock')),
    ).toBe(true);
  });
  it('no permite reactivar un período cerrado ni borrar su historial', async () => {
    const inactive = database({ inactive: true });
    await expect(
      updateResponsibility(inactive.pool, actor, id, { status: 'active' }),
    ).rejects.toThrow('no se reactiva');
    const existing = database({ current: true });
    await expect(
      deleteResponsibility(existing.pool, actor, id),
    ).rejects.toThrow('historial');
    expect(
      existing.queries.some((query) =>
        query.sql.includes('deleted_at = now()'),
      ),
    ).toBe(false);
  });
  it.each(['designation', 'retirement'] as const)(
    'valida autoevaluación sin una columna deleted_at inexistente: %s',
    async (action) => {
      const fake = database();
      if (action === 'designation') {
        await createResponsibility(fake.pool, actor, {
          audience: 'sst_responsible',
          responsibility: 'Responsable del SG-SST: Camila Prueba',
          evidence_path: 'act.pdf',
          signed_date: '2026-11-14',
          designation,
        });
      } else {
        await updateResponsibility(fake.pool, actor, id, { retirement });
      }
      const checks = fake.queries.filter((query) =>
        query.sql.includes('FROM sst.self_assessments'),
      );
      expect(checks).toHaveLength(1);
      const check = checks[0]!;
      expect(check.sql).not.toContain('deleted_at');
      expect(check.sql).toContain("status = 'finalized'");
      expect(check.params).toEqual([actor.tenantId, 2026]);
    },
  );
  it('respeta autoevaluación finalizada', async () => {
    const fake = database({ finalized: true });
    await expect(
      updateResponsibility(fake.pool, actor, id, { retirement }),
    ).rejects.toThrow('solo lectura');
    expect(
      fake.queries.some((query) =>
        query.sql.includes('INSERT INTO sst.sst_responsibles'),
      ),
    ).toBe(false);
  });
  it('revierte si falla la persistencia del historial', async () => {
    const fake = database({ endFailure: true });
    await expect(
      updateResponsibility(fake.pool, actor, id, { retirement }),
    ).rejects.toThrow('Error interno de base de datos');
    expect(fake.queries.at(-1)?.sql).toBe('ROLLBACK');
    expect(saveStandardRecordWithClient).not.toHaveBeenCalled();
  });
  it('exige motivo y valida fechas reales y el detalle de otra causa', () => {
    expect(
      sstRetirementSchema.safeParse({ ...retirement, reason: '' }).success,
    ).toBe(false);
    expect(
      sstRetirementSchema.safeParse({ ...retirement, end_date: '2026-02-30' })
        .success,
    ).toBe(false);
    expect(
      sstRetirementSchema.safeParse({
        ...retirement,
        reason: 'Otra causa',
        notes: '',
      }).success,
    ).toBe(false);
  });
  it('no permite cambiar de persona al editar documentación', async () => {
    const fake = database();
    await expect(
      updateResponsibility(fake.pool, actor, id, {
        employee_id: '22222222-2222-4222-8222-222222222222',
        designation,
      }),
    ).rejects.toThrow('cambiar de persona');
    expect(saveStandardRecordWithClient).not.toHaveBeenCalled();
  });
  it('revierte también si falla el guardado del registro después del retiro', async () => {
    const fake = database();
    vi.mocked(saveStandardRecordWithClient).mockRejectedValueOnce(
      new Error('record failure'),
    );
    await expect(
      updateResponsibility(fake.pool, actor, id, { retirement }),
    ).rejects.toThrow('Error interno de base de datos');
    expect(
      fake.queries.some((query) =>
        query.sql.includes('SET standard_code = $2'),
      ),
    ).toBe(true);
    expect(fake.queries.at(-1)?.sql).toBe('ROLLBACK');
  });
  it.each([
    [0, 0, 'non_compliant'],
    [1, 0, 'partial'],
    [1, 1, 'compliant'],
  ])(
    'evalúa solo responsables y actos vigentes: %s / %s',
    async (assignments, evidence, expected) => {
      const fake = createFakePool((sql) =>
        sql.includes('AS evidence_1_1_1')
          ? ok([
              {
                responsibility_sst: assignments,
                evidence_1_1_1: evidence,
              },
            ])
          : ok(),
      );
      const client = await fake.pool.connect();
      const results = await loadAutoEvidence(client, actor.tenantId, 2026);
      expect(results.get('responsibility_sst')?.status).toBe(expected);
      const statsSql = fake.queries.find((query) =>
        query.sql.includes('AS evidence_1_1_1'),
      )!.sql;
      expect(statsSql).toContain(
        "r.evidence_path IS NOT NULL AND r.evidence_path <> ''",
      );
      expect(statsSql).not.toContain("e.standard_code = '1.1.1'");
      client.release();
    },
  );
  it.each([
    [0, 0, 0, 0, 0, 'non_compliant'],
    [2, 2, 1, 1, 1, 'partial'],
    [2, 2, 2, 1, 1, 'compliant'],
    [2, 1, 1, 1, 0, 'partial'],
  ])(
    'evalúa trabajadores de alto riesgo, mediciones y dosimetría: %s/%s/%s/%s/%s',
    async (active, measurements, pension, radiation, dosimetry, expected) => {
      const fake = createFakePool((sql) =>
        sql.includes('AS high_risk_active')
          ? ok([
              {
                high_risk_active: active,
                high_risk_with_measurements: measurements,
                high_risk_with_pension: pension,
                high_risk_radiation: radiation,
                high_risk_with_dosimetry: dosimetry,
              },
            ])
          : ok(),
      );
      const client = await fake.pool.connect();
      const results = await loadAutoEvidence(client, actor.tenantId, 2026);
      expect(results.get('high_risk_workers')?.status).toBe(expected);
      client.release();
    },
  );
  it('rechaza una designación sin el PDF de la licencia', async () => {
    const fake = database();
    await expect(
      updateResponsibility(fake.pool, actor, id, {
        designation: {
          ...designation,
          full_name: 'Diana Prueba',
          document_number: 'TEST-1',
          license_file_path: null,
        },
      }),
    ).rejects.toThrow('Faltan soportes');
  });
  it('rechaza una licencia SST vencida', async () => {
    const fake = database();
    await expect(
      updateResponsibility(fake.pool, actor, id, {
        designation: {
          ...designation,
          full_name: 'Diana Prueba',
          document_number: 'TEST-1',
          license_expires_at: '2020-01-01',
        },
      }),
    ).rejects.toThrow('licencia SST está vencida');
  });
  it('rechaza un curso de 50 horas vencido', async () => {
    const fake = database();
    await expect(
      updateResponsibility(fake.pool, actor, id, {
        designation: {
          ...designation,
          full_name: 'Diana Prueba',
          document_number: 'TEST-1',
          course_expires_at: '2020-01-01',
        },
      }),
    ).rejects.toThrow('certificado de 50 horas está vencido');
  });
});
